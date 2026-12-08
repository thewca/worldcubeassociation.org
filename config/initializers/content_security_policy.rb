# frozen_string_literal: true

# Be sure to restart your server when you modify this file.

# See the Securing Rails Applications Guide for more information:
# https://guides.rubyonrails.org/security.html#content-security-policy-header

Rails.application.configure do
  config.content_security_policy do |policy|
    policy.default_src :self, :https
    policy.base_uri    :self
     policy.connect_src :self, :https, "http://localhost:3035", "ws://localhost:3035" if Rails.env.development?
    policy.object_src  :none
    # Organizers embed images from arbitrary hosts in competition markdown.
    policy.img_src     :self, :https, :data, :blob
    policy.font_src    :self, :https, :data
    # Semantic UI, Bootstrap and React set inline styles all over the place.
    #   This must not carry a nonce, otherwise browsers ignore 'unsafe-inline'.
    policy.style_src   :self, :https, :unsafe_inline
    # 'strict-dynamic' lets nonced scripts load their own dependencies (AdSense, gtag, PayPal, Stripe, reCAPTCHA).
    #   The nonce makes browsers ignore 'unsafe-inline' and 'strict-dynamic' makes them ignore https:, both are only fallbacks for older ones.
    policy.script_src  :strict_dynamic, :https, :unsafe_inline
  end

  config.content_security_policy_nonce_generator = ->(_request) { SecureRandom.base64(16) }
  config.content_security_policy_nonce_directives = %w[script-src]

  # Adds the nonce to `javascript_include_tag` and therefore also to Shakapacker's `javascript_pack_tag`.
  config.content_security_policy_nonce_auto = true

  # TODO: Enforce once production stops reporting violations that we haven't accounted for.
  config.content_security_policy_report_only = true
end
