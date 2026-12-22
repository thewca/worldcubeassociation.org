# frozen_string_literal: true

module Live
  module ErrorCodes
    # Round lifecycle errors
    PREVIOUS_ROUND_NOT_FINISHED = -1000
    ROUND_ALREADY_OPEN = -1001
    NO_COMPETITORS_ADVANCING = -1002
    REGULATION_9M1_VIOLATED = -1003
    REGULATION_9M2_VIOLATED = -1004
    REGULATION_9M3_VIOLATED = -1005
    ROUND_LOCKED = -1006
    ROUND_HAS_RESULTS = -1007

    # Keyed by the clause of https://www.worldcubeassociation.org/regulations/#9m
    REGULATION_9M_VIOLATIONS = {
      "9m1" => REGULATION_9M1_VIOLATED,
      "9m2" => REGULATION_9M2_VIOLATED,
      "9m3" => REGULATION_9M3_VIOLATED,
    }.freeze

    # Competitor errors
    ROUND_NOT_OPEN = -2000
    COMPETITOR_HAS_RESULTS = -2001
    CANNOT_ADVANCE_IN_FIRST_ROUND = -2002
    ADVANCING_COMPETITORS_MISMATCH = -2003
    QUITTING_EMPTIES_ROUND = -2004

    # Result entry errors
    COMPETITOR_NOT_IN_ROUND = -3000
    ZERO_ATTEMPT_VALUE = -3001
    NO_ATTEMPTS = -3002
  end
end
