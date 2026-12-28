# frozen_string_literal: true

class Accounts::PasswordsController < Devise::PasswordsController
  # We delegate the create method to the super class
  # rubocop:disable-next Rails/LexicallyScopedActionFilter
  before_action :check_captcha, only: [:create]

  private

    def check_captcha
      return if verify_recaptcha

      # Re-rendering the form with the submitted login would show the conversion message,
      # which reveals whether a WCA ID has an account.
      redirect_to new_user_password_path
    end
end
