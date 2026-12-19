# frozen_string_literal: true

module Admin
  class ResultsController < AdminController
    # NOTE: authentication is performed by admin controller

    POSTING_USER_SERIALIZE_OPTIONS = {
      only: %w[id name],
      methods: [],
      include: [],
    }.freeze

    POSTING_COMPETITION_SERIALIZE_OPTIONS = {
      only: %w[id name results_submitted_at],
      methods: %w[city country_iso2],
      include: {
        posting_user: POSTING_USER_SERIALIZE_OPTIONS,
        result_ticket: {
          only: %w[id],
          include: {
            metadata: {
              only: %w[status],
              include: [],
            },
          },
        },
      },
    }.freeze

    def posting_index
      pending_competitions = Competition.pending_posting
                                        .includes(:country, :posting_user, result_ticket: :metadata)
                                        .order(results_submitted_at: :asc)
      render json: {
        current_user: current_user.as_json(POSTING_USER_SERIALIZE_OPTIONS),
        competitions: pending_competitions.as_json(POSTING_COMPETITION_SERIALIZE_OPTIONS),
      }
    end

    before_action :set_competition, only: %i[lock_posting unlock_posting]

    def lock_posting
      error_response = @competition.with_lock do
        if !@competition.pending_posting?
          [:unprocessable_content, "This competition is not pending posting."]
        elsif @competition.posting_user.present?
          [:conflict, "This competition is already locked by #{@competition.posting_user.name}."]
        else
          ticket_metadata = @competition.tickets_competition_result&.lock!
          ticket_metadata.update!(status: TicketsCompetitionResult.statuses[:locked_for_posting]) if ticket_metadata&.submitted?
          @competition.update!(posting_user: current_user)
          nil
        end
      end

      if error_response
        status, message = error_response
        return render status: status, json: { error: message }
      end

      render json: @competition.as_json(POSTING_COMPETITION_SERIALIZE_OPTIONS)
    end

    def unlock_posting
      error_response = @competition.with_lock do
        if !@competition.pending_posting?
          [:unprocessable_content, "This competition is not pending posting."]
        elsif @competition.posting_user.nil?
          [:unprocessable_content, "This competition is not locked."]
        elsif @competition.posting_user != current_user
          [:forbidden, "You can only unlock competitions assigned to you."]
        else
          ticket_metadata = @competition.tickets_competition_result&.lock!
          if ticket_metadata.present? && !ticket_metadata.unlockable?
            [:unprocessable_content, "Cannot unlock competition because processing has already started."]
          else
            ticket_metadata.update!(status: TicketsCompetitionResult.statuses[:submitted]) if ticket_metadata&.locked_for_posting?
            @competition.update!(posting_user: nil)
            nil
          end
        end
      end

      if error_response
        status, message = error_response
        return render status: status, json: { error: message }
      end

      render json: @competition.as_json(POSTING_COMPETITION_SERIALIZE_OPTIONS)
    end

    def show
      respond_to do |format|
        format.json { render json: Result.find(params.require(:id)) }
      end
    end

    def new
      competition = Competition.find(params.require(:competition_id))
      round = Round.find(params.require(:round_id))
      # Create some basic attributes for that empty result.
      # Using Result.new wouldn't work here: we have no idea what the country
      # could be and so on, so serialization would fail.
      @result = {
        competition_id: competition.id,
        round_type_id: round.round_type_id,
        round_id: round.id,
        format_id: round.format.id,
        event_id: round.event.id,
      }
    end

    def show_events_data
      competition = Competition.find(params.require(:competition_id))
      events_data = competition.competition_events.to_h do |ce|
        [ce.event_id, {
          eventId: ce.event_id,
          rounds: ce.rounds.map do |r|
            {
              roundId: r.id,
              roundTypeId: r.round_type_id,
              formatId: r.format_id,
            }
          end,
        }]
      end

      respond_to do |format|
        format.json { render json: events_data }
      end
    end

    def edit
      @result = Result.includes(:competition).find(params.require(:id))
    end

    def create
      # Build a brand new result, validations will make sure the specified round
      # data are valid.
      result = Result.new(result_params)

      attempt_attributes = Result.unpack_attempt_attributes(attempts_params)
      result.result_attempts.build(attempt_attributes)

      if result.save
        # We just inserted a new result, make sure we at least give it the
        # correct position.
        validator = ResultsValidators::PositionsValidator.new(apply_fixes: true)
        validator.validate(competition_ids: [result.competition_id])
        render json: {
          messages: ["Result inserted!"].concat(validator.infos.map(&:to_s)),
        }
      else
        render json: {
          errors: result.errors.map(&:full_message),
        }
      end
    end

    def update
      result = Result.find(params.require(:id))
      # Since we may move the result to another competition, we want to validate
      # both competitions if needed.
      competitions_to_validate = [result.competition_id]

      result_updated = result.with_transaction_returning_status do
        attempt_attributes = Result.unpack_attempt_attributes(attempts_params, result_id: result.id)
        ResultAttempt.upsert_all(attempt_attributes)

        attempt_numbers = attempt_attributes.pluck(:attempt_number)
        result.result_attempts.where.not(attempt_number: attempt_numbers).delete_all

        result.update(result_params)
      end

      if result_updated
        competitions_to_validate << result.competition_id
        competitions_to_validate.uniq!
        validator = ResultsValidators::PositionsValidator.new(apply_fixes: true)
        validator.validate(competition_ids: competitions_to_validate)
        info = if result.saved_changes.empty?
                 ["It looks like you submitted the exact same result, so no changes were made."]
               else
                 ["The result was saved."]
               end
        info << "The results was moved to another competition, make sure to check the competition validators for both of them." if competitions_to_validate.size > 1
        render json: {
          # Make sure we emit the competition's id next to the info, because we
          # may validate multiple competitions at the same time.
          messages: info.concat(validator.infos.map { |i| "[#{i.competition_id}]#{i}" }),
        }
      else
        render json: {
          errors: result.errors.map(&:full_message),
        }
      end
    end

    def destroy
      result = Result.find(params.require(:id))
      competition_id = result.competition_id
      result.destroy!

      # Create a results validator to fix positions if needed
      validator = ResultsValidators::PositionsValidator.new(apply_fixes: true)
      validator.validate(competition_ids: [competition_id])

      render json: {
        messages: ["Result deleted!"].concat(validator.infos.map(&:to_s)),
      }
    end

    private def set_competition
      @competition = Competition.find(params.require(:competition_id))
    end

    private def result_params
      params.expect(result: %i[competition_id round_type_id round_id event_id
                               format_id person_name person_id country_id
                               best average
                               regional_single_record regional_average_record])
    end

    private def attempts_params
      # This is Rails notation for saying "the key `attempts` should hold an array of values".
      params.expect(attempts: [])
    end
  end
end
