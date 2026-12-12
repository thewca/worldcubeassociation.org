# frozen_string_literal: true

Rails.application.config.middleware.insert_before 0, Rack::Cors do
  allow do
    origins '*'

    if Rails.env.local?
      resource '*',
               headers: :any,
               expose: %i[Authorization Total Per-Page Link],
               methods: :any
    else
      resource(
        '/api/v0/*',
        headers: %w[Origin X-Requested-With Content-Type Accept Authorization],
        methods: %i[get post delete put patch options head],
        expose: %w[Total Per-Page Link],
        max_age: 0,
        credentials: false,
      )

      resource(
        '/api/v1/*',
        headers: %w[Origin X-Requested-With Content-Type Accept Authorization],
        methods: %i[get post delete put patch options head],
        expose: %w[Total Per-Page Link],
        max_age: 0,
        credentials: false,
      )

      # OIDC-relevant endpoints.
      #   See https://gitlab.com/gitlab-org/gitlab/-/merge_requests/63276/diffs for an example reference,
      #   although they are much stricter about OPTIONS in their PR whereas we just add it normally.
      resource '/.well-known/*', headers: :any, methods: %i[get head options], credentials: false
      resource '/oauth/discovery/*', headers: :any, methods: %i[get head options], credentials: false
      resource '/oauth/token', headers: %w[Authorization], methods: %i[post options], credentials: false
      resource '/oauth/revoke', headers: %w[Authorization], methods: %i[post options], credentials: false
      resource '/oauth/userinfo', headers: %w[Authorization], methods: %i[get head post options], credentials: false
    end
  end
end
