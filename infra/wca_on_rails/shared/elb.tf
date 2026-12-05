resource "aws_security_group" "lb" {
  name        = "${var.name_prefix}-load-balancer"
  description = "Production load balancer"
  vpc_id      = aws_default_vpc.default.id

  ingress {
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
    description = "Allow HTTP"
  }

  ingress {
    from_port        = 80
    to_port          = 80
    protocol         = "tcp"
    ipv6_cidr_blocks = ["::/0"]
    description      = "Allow HTTP IPV6"
  }

  ingress {
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
    description = "Allow HTTPS"
  }

  ingress {
    from_port   = 444
    to_port     = 444
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
    description = "Allow Mailcatcher"
  }

  ingress {
    from_port        = 443
    to_port          = 443
    protocol         = "tcp"
    ipv6_cidr_blocks = ["::/0"]
    description      = "Allow HTTPS IPV6"
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
    description = "Allow all egress"
  }

  tags = {
    Name = "${var.name_prefix}-load-balancer"
  }
}

resource "aws_lb" "this" {
  name                       = var.name_prefix
  internal                   = false
  load_balancer_type         = "application"
  security_groups            = [aws_security_group.lb.id]
  subnets                    = [aws_default_subnet.default_az1.id, "subnet-0349cc3938fa60ef5", aws_default_subnet.default_az3.id, aws_default_subnet.default_az4.id]
  ip_address_type            = "ipv4"
  enable_deletion_protection = true

  access_logs {
    prefix  = "elb-access-logs/log"
    enabled = true
    bucket  = "wca-on-rails-prod"
  }

  idle_timeout = 60
}

data "aws_acm_certificate" "this" {
  domain   = "*.worldcubeassociation.org"
  statuses = ["ISSUED"]
}

resource "aws_lb_target_group" "rails-production" {
  name        = "wca-main-production-${count.index}"
  port        = 3000
  protocol    = "HTTP"
  vpc_id      = aws_default_vpc.default.id
  target_type = "ip"
  count       = 2

  deregistration_delay = 10
  health_check {
    interval            = 10
    path                = "/api/v0/healthcheck"
    port                = "traffic-port"
    protocol            = "HTTP"
    timeout             = 5
    healthy_threshold   = 2
    unhealthy_threshold = 5
    matcher             = 200
  }
  tags = {
    Name = var.name_prefix
    Env  = "production"
  }
}

resource "aws_lb_target_group" "nextjs-staging" {
  name        = "nextjs-staging"
  port        = 3000
  protocol    = "HTTP"
  vpc_id      = aws_default_vpc.default.id
  target_type = "ip"

  deregistration_delay = 10
  health_check {
    interval            = 10
    path                = "/"
    port                = "traffic-port"
    protocol            = "HTTP"
    timeout             = 5
    healthy_threshold   = 2
    unhealthy_threshold = 5
    matcher             = 200
  }
  tags = {
    Name = "${var.name_prefix}-nextjs"
    Env  = "staging"
  }
}

resource "aws_lb_target_group" "nextjs-production" {
  name        = "nextjs-production"
  port        = 3000
  protocol    = "HTTP"
  vpc_id      = aws_default_vpc.default.id
  target_type = "ip"

  deregistration_delay = 10
  health_check {
    interval            = 10
    path                = "/api/health"
    port                = "traffic-port"
    protocol            = "HTTP"
    timeout             = 5
    healthy_threshold   = 2
    unhealthy_threshold = 6
    matcher             = 200
  }
  tags = {
    Name = "${var.name_prefix}-nextjs"
    Env  = "production"
  }
}

resource "aws_lb_target_group" "auxiliary" {
  name        = "wca-auxiliary"
  port        = 80
  protocol    = "HTTP"
  vpc_id      = aws_default_vpc.default.id
  target_type = "ip"

  deregistration_delay = 10
  health_check {
    interval            = 60
    path                = "/"
    port                = "traffic-port"
    protocol            = "HTTP"
    timeout             = 5
    healthy_threshold   = 2
    unhealthy_threshold = 5
    matcher             = 200
  }
  tags = {
    Name = var.name_prefix
    Env  = "production"
  }
}

resource "aws_lb_target_group" "rails-staging" {
  name        = "wca-rails-staging"
  port        = 3000
  protocol    = "HTTP"
  vpc_id      = aws_default_vpc.default.id
  target_type = "ip"

  deregistration_delay = 10
  health_check {
    interval            = 5
    path                = "/api/v0/healthcheck"
    port                = "traffic-port"
    protocol            = "HTTP"
    timeout             = 2
    healthy_threshold   = 2
    unhealthy_threshold = 5
    matcher             = 200
  }
  tags = {
    Name = var.name_prefix
    Env  = "staging"
  }
}

resource "aws_lb_target_group" "anycable-staging" {
  name        = "wca-anycable-staging"
  port        = 8085
  protocol    = "HTTP"
  vpc_id      = aws_default_vpc.default.id
  target_type = "ip"

  deregistration_delay = 10
  health_check {
    interval            = 5
    path                = "/health"
    port                = "traffic-port"
    protocol            = "HTTP"
    timeout             = 2
    healthy_threshold   = 2
    unhealthy_threshold = 5
    matcher             = 200
  }
  tags = {
    Name = var.name_prefix
    Env  = "staging"
  }
}

resource "aws_lb_target_group" "anycable-production" {
  name        = "wca-anycable-production"
  port        = 8085
  protocol    = "HTTP"
  vpc_id      = aws_default_vpc.default.id
  target_type = "ip"

  deregistration_delay = 10
  health_check {
    interval            = 5
    path                = "/health"
    port                = "traffic-port"
    protocol            = "HTTP"
    timeout             = 2
    healthy_threshold   = 2
    unhealthy_threshold = 5
    matcher             = 200
  }
  tags = {
    Name = var.name_prefix
    Env  = "production"
  }
}

resource "aws_lb_target_group" "rails-staging-api" {
  name        = "wca-rails-staging-api"
  port        = 3000
  protocol    = "HTTP"
  vpc_id      = aws_default_vpc.default.id
  target_type = "ip"

  deregistration_delay = 10
  health_check {
    interval            = 5
    path                = "/api/v0/healthcheck"
    port                = "traffic-port"
    protocol            = "HTTP"
    timeout             = 2
    healthy_threshold   = 2
    unhealthy_threshold = 5
    matcher             = 200
  }
  tags = {
    Name = var.name_prefix
    Env  = "staging"
  }
}

resource "aws_lb_target_group" "mailcatcher-staging" {
  name        = "wca-staging-mailcatcher"
  port        = 1080
  protocol    = "HTTP"
  vpc_id      = aws_default_vpc.default.id
  target_type = "ip"

  deregistration_delay = 10
  health_check {
    interval            = 60
    path                = "/"
    port                = "traffic-port"
    protocol            = "HTTP"
    timeout             = 5
    healthy_threshold   = 2
    unhealthy_threshold = 5
    matcher             = 200
  }
  tags = {
    Name = "${var.name_prefix}-mailcatcher"
    Env  = "staging"
  }
}

resource "aws_lb_target_group" "pma-staging" {
  name        = "wca-main-pma"
  port        = 80
  protocol    = "HTTP"
  vpc_id      = aws_default_vpc.default.id
  target_type = "ip"

  deregistration_delay = 10
  health_check {
    interval            = 60
    path                = "/"
    port                = "traffic-port"
    protocol            = "HTTP"
    timeout             = 5
    healthy_threshold   = 2
    unhealthy_threshold = 5
    matcher             = 200
  }
  tags = {
    Name = var.name_prefix
    Env  = "staging"
  }
}

resource "aws_lb_listener" "https" {
  load_balancer_arn = aws_lb.this.arn

  port            = 443
  protocol        = "HTTPS"
  ssl_policy      = "ELBSecurityPolicy-TLS13-1-2-2021-06"
  certificate_arn = data.aws_acm_certificate.this.arn

  default_action {
    target_group_arn = aws_lb_target_group.rails-production[0].arn
    type             = "forward"
  }

  lifecycle {
    # The target group changes during Blue/Green deployment
    ignore_changes = [default_action]
  }

  tags = {
    Name = "${var.name_prefix}-https"
  }
}

# Client secret of https://www.worldcubeassociation.org/oauth/applications/1069
data "aws_secretsmanager_secret_version" "pma_auth" {
  secret_id = "pma-auth-secret"
}

data "aws_secretsmanager_secret_version" "mailcatcher_oidc" {
  secret_id = "mailcatcher-auth-secret"
}

resource "aws_lb_listener" "mailcatcher" {
  load_balancer_arn = aws_lb.this.arn

  port            = 444
  protocol        = "HTTPS"
  ssl_policy      = "ELBSecurityPolicy-TLS13-1-2-2021-06"
  certificate_arn = data.aws_acm_certificate.this.arn

  default_action {
    authenticate_oidc {
      authorization_endpoint     = "https://www.worldcubeassociation.org/oauth/authorize"
      client_id                  = "6HZHrH41whplLhezgdCYSti7ROqhaOcxO1zKlN1NQ6I"
      client_secret              = data.aws_secretsmanager_secret_version.mailcatcher_oidc.secret_string
      issuer                     = "https://www.worldcubeassociation.org"
      token_endpoint             = "https://www.worldcubeassociation.org/oauth/token"
      user_info_endpoint         = "https://www.worldcubeassociation.org/oauth/userinfo"
      scope                      = "openid"
      session_cookie_name        = "AWSELBAuthSessionCookieMailcatcher"
      on_unauthenticated_request = "authenticate"
    }
    type = "authenticate-oidc"
  }

  default_action {
    target_group_arn = aws_lb_target_group.mailcatcher-staging.arn
    type             = "forward"
  }

  tags = {
    Name = "${var.name_prefix}-mailcatcher"
  }
}

resource "aws_lb_listener" "http" {
  load_balancer_arn = aws_lb.this.arn

  port     = 80
  protocol = "HTTP"

  default_action {
    type = "redirect"

    redirect {
      port        = "443"
      protocol    = "HTTPS"
      status_code = "HTTP_301"
    }
  }

  tags = {
    Name = "${var.name_prefix}-http"
  }
}

resource "aws_lb_listener_rule" "pma_forward_prod" {
  listener_arn = aws_lb_listener.https.arn
  priority     = 50

  action {
    authenticate_oidc {
      authorization_endpoint     = "https://www.worldcubeassociation.org/oauth/authorize"
      client_id                  = "B9ntPrf7icOTdAXUYAePf1Y_T2AMnhwQJsYdme95FC4"
      client_secret              = data.aws_secretsmanager_secret_version.pma_auth.secret_string
      issuer                     = "https://www.worldcubeassociation.org"
      token_endpoint             = "https://www.worldcubeassociation.org/oauth/token"
      user_info_endpoint         = "https://www.worldcubeassociation.org/oauth/userinfo"
      scope                      = "openid"
      session_cookie_name        = "AWSELBAuthSessionCookie"
      on_unauthenticated_request = "authenticate"
    }
    type = "authenticate-oidc"
  }
  action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.auxiliary.arn
  }

  condition {
    host_header {
      values = ["www.worldcubeassociation.org", "worldcubeassociation.org"]
    }
  }

  condition {
    path_pattern {
      values = ["/results/database*"]
    }
  }
}

moved {
  from = aws_lb_listener_rule.next_forward_prod
  to   = aws_lb_listener_rule.next_redirect_prod
}

# Next is served from www now, so send links to the old beta host there.
resource "aws_lb_listener_rule" "next_redirect_prod" {
  listener_arn = aws_lb_listener.https.arn
  priority     = 110

  action {
    type = "redirect"

    redirect {
      host        = "www.worldcubeassociation.org"
      status_code = "HTTP_302"
    }
  }

  condition {
    host_header {
      values = ["next.worldcubeassociation.org"]
    }
  }
}

resource "aws_lb_listener_rule" "rails_forward_staging" {
  listener_arn = aws_lb_listener.https.arn
  priority     = 60

  action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.rails-staging.arn
  }

  condition {
    host_header {
      values = ["staging.worldcubeassociation.org"]
    }
  }
}

# The rules below forward every path the Next frontend serves; anything else
# falls through to Rails (the listener default on production, priority 60 on
# staging). Page rules only forward GET and HEAD, because Rails still answers
# writes on the same paths, such as PATCH /competitions/:id from the edit form.
#
# An ALB rule accepts at most 5 condition values, and the host header and the
# two methods spend 3 of them, which leaves 2 patterns per page rule. Assets
# keep every method because auth and Payload are written to through them.
#
# Every pattern is anchored, and the id-shaped ones are deliberately narrow: a
# looser `[^/]+` would also swallow Rails-only pages that sit at the same shape,
# such as /competitions/new, /persons/new_id and /persons/results.
locals {
  next_forward_rules = [
    {
      name                 = "assets"
      forwards_all_methods = true
      patterns             = ["^/_next/.*$", "^/api/(auth|payload)/.*$", "^/payload(/.*)?$"]
    },
    # Next serves competition tabs under /custom-tabs/ so that this cannot
    # collide with Rails' /tabs/new, which creates one. The ALB decodes %2F
    # before matching, so a tab name like "Travel / Anreise" arrives with a
    # slash in it, which is why the tab name is not limited to one segment.
    {
      name                 = "live"
      forwards_all_methods = false
      patterns             = ["^/competitions/[^/]+/live(/.*)?$", "^/competitions/[^/]+/custom-tabs/.+$"]
    },
    # `/posts` is broader than the two routes Next has, but it is what staging
    # has always forwarded, so leave it be: posts are addressed by slug, and a
    # tighter pattern risks sending real post URLs to the wrong backend.
    {
      name                 = "icons_and_posts"
      forwards_all_methods = false
      patterns             = ["^/(icon\\.svg|apple-icon\\.png|robots\\.txt)$", "^/posts.*$"]
    },
    {
      name                 = "pages"
      forwards_all_methods = false
      patterns = [
        "^/((about|dashboard|delegates|disclaimer|documents|faq|logo|privacy|search|translators)/?)?$",
        "^/(executives|officers-and-board|organizations|score-tools|speedcubing-history|teams-committees)/?$",
      ]
    },
    {
      name                 = "results"
      forwards_all_methods = false
      patterns             = ["^/results/(rankings|records)/?$", "^/export/(developer|results)/?$"]
    },
    {
      name                 = "regulations"
      forwards_all_methods = false
      patterns             = ["^/regulations(/(about|history|scrambles|translations))?/?$", "^/regulations/(history/official|translations)/[^/]+/?$"]
    },
    {
      name                 = "records"
      forwards_all_methods = false
      patterns             = ["^/persons/[0-9]{4}[A-Z]{4}[0-9]{2}/?$", "^/incidents(/[0-9]+)?/?$"]
    },
    # Competition ids all end in a four digit year, which keeps /competitions/new
    # and /competitions/for_senior on Rails.
    {
      name                 = "competitions"
      forwards_all_methods = false
      patterns             = ["^/competitions(/mine)?/?$", "^/competitions/[A-Za-z0-9]+[0-9]{4}/?$"]
    },
    {
      name                 = "competition_tabs"
      forwards_all_methods = false
      patterns             = ["^/competitions/[^/]+/(admin|competitors|events|podiums|register|schedule|scrambles)/?$", "^/competitions/[^/]+/results/(all|by-person)/?$"]
    },
  ]

  # Staging's must stay ahead of rails_forward_staging_api (40), which would
  # otherwise take /api/auth. The listener also holds rules created outside
  # Terraform (e.g. the /contact/website redirect at 29), so check the live
  # listener before moving either range.
  next_forward_first_priority = {
    staging    = 11
    production = 61
  }
}

resource "aws_lb_listener_rule" "rails_forward_next_staging" {
  for_each = { for index, rule in local.next_forward_rules : rule.name => merge(rule, { index = index }) }

  listener_arn = aws_lb_listener.https.arn
  priority     = local.next_forward_first_priority.staging + each.value.index

  action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.nextjs-staging.arn
  }

  condition {
    host_header {
      values = ["staging.worldcubeassociation.org"]
    }
  }

  dynamic "condition" {
    for_each = each.value.forwards_all_methods ? [] : [["GET", "HEAD"]]

    content {
      http_request_method {
        values = condition.value
      }
    }
  }

  condition {
    path_pattern {
      regex_values = each.value.patterns
    }
  }
}

resource "aws_lb_listener_rule" "rails_forward_next_production" {
  for_each = { for index, rule in local.next_forward_rules : rule.name => merge(rule, { index = index }) }

  listener_arn = aws_lb_listener.https.arn
  priority     = local.next_forward_first_priority.production + each.value.index

  action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.nextjs-production.arn
  }

  condition {
    host_header {
      values = ["www.worldcubeassociation.org"]
    }
  }

  dynamic "condition" {
    for_each = each.value.forwards_all_methods ? [] : [["GET", "HEAD"]]

    content {
      http_request_method {
        values = condition.value
      }
    }
  }

  condition {
    path_pattern {
      regex_values = each.value.patterns
    }
  }
}

resource "aws_lb_listener_rule" "anycable_forward_staging" {
  listener_arn = aws_lb_listener.https.arn
  priority     = 35

  action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.anycable-staging.arn
  }

  condition {
    host_header {
      values = ["staging.worldcubeassociation.org"]
    }
  }

  condition {
    path_pattern {
      values = [var.anycable_path]
    }
  }
}

resource "aws_lb_listener_rule" "anycable_forward_prod" {
  listener_arn = aws_lb_listener.https.arn
  priority     = 34

  action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.anycable-production.arn
  }

  condition {
    host_header {
      values = ["www.worldcubeassociation.org"]
    }
  }

  condition {
    path_pattern {
      values = [var.anycable_path]
    }
  }
}

resource "aws_lb_listener_rule" "rails_forward_staging_api" {
  listener_arn = aws_lb_listener.https.arn
  priority     = 40

  action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.rails-staging-api.arn
  }

  condition {
    host_header {
      values = ["staging.worldcubeassociation.org"]
    }
  }

  condition {
    path_pattern {
      values = ["/api*"]
    }
  }
}

resource "aws_lb_listener_rule" "pma_forward_staging" {
  listener_arn = aws_lb_listener.https.arn
  priority     = 20

  action {
    authenticate_oidc {
      authorization_endpoint     = "https://staging.worldcubeassociation.org/oauth/authorize"
      client_id                  = "example-application-id"
      client_secret              = "example-secret"
      issuer                     = "https://staging.worldcubeassociation.org"
      token_endpoint             = "https://staging.worldcubeassociation.org/oauth/token"
      user_info_endpoint         = "https://staging.worldcubeassociation.org/oauth/userinfo"
      scope                      = "openid"
      session_cookie_name        = "AWSELBAuthSessionCookieStaging"
      on_unauthenticated_request = "authenticate"
    }
    type = "authenticate-oidc"
  }

  action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.pma-staging.arn
  }

  condition {
    host_header {
      values = ["staging.worldcubeassociation.org"]
    }
  }

  condition {
    path_pattern {
      values = ["/results/database*"]
    }
  }
}

# The rules below were created by hand and later imported (see ../imports.tf).
# Their target groups belong to other services and are not managed here: the
# statistics one comes from thewca/statistics (iac/alb.tf), the others were
# created by hand.
locals {
  external_target_group_arns = {
    moodle         = "arn:aws:elasticloadbalancing:us-west-2:285938427530:targetgroup/MoodlePoCTargetGroup/bd005e5f7b17ed33"
    weblate        = "arn:aws:elasticloadbalancing:us-west-2:285938427530:targetgroup/wca-weblate-pilot/d80ae93fcc438c70"
    tnoodle_api    = "arn:aws:elasticloadbalancing:us-west-2:285938427530:targetgroup/kctg120240106024456273500000001/3196baab67fa9dd2"
    statistics_api = "arn:aws:elasticloadbalancing:us-west-2:285938427530:targetgroup/stttg220230801215338540400000002/18bf7a30de906c0a"
  }
}

resource "aws_lb_listener_rule" "contact_website_redirect" {
  listener_arn = aws_lb_listener.https.arn
  priority     = 29

  action {
    type = "redirect"

    redirect {
      protocol    = "HTTPS"
      port        = "#{port}"
      host        = "#{host}"
      path        = "/contact"
      query       = "#{query}"
      status_code = "HTTP_301"
    }
  }

  condition {
    path_pattern {
      values = ["/contact/website"]
    }
  }
}

resource "aws_lb_listener_rule" "moodle_forward" {
  listener_arn = aws_lb_listener.https.arn
  priority     = 70

  action {
    type             = "forward"
    target_group_arn = local.external_target_group_arns.moodle
  }

  condition {
    host_header {
      values = ["moodle.worldcubeassociation.org"]
    }
  }

  tags = {
    Name = "MoodlePoc"
  }
}

resource "aws_lb_listener_rule" "apex_to_www_redirect" {
  listener_arn = aws_lb_listener.https.arn
  priority     = 80

  action {
    type = "redirect"

    redirect {
      protocol    = "HTTPS"
      port        = "443"
      host        = "www.#{host}"
      path        = "/#{path}"
      query       = "#{query}"
      status_code = "HTTP_301"
    }
  }

  condition {
    host_header {
      values = ["worldcubeassociation.org"]
    }
  }

  tags = {
    Name = "non www to www"
  }
}

resource "aws_lb_listener_rule" "tnoodle_jar_redirect" {
  listener_arn = aws_lb_listener.https.arn
  priority     = 90

  action {
    type = "redirect"

    redirect {
      protocol    = "HTTPS"
      port        = "443"
      host        = "github.com"
      path        = "/thewca/tnoodle/releases/download/v1.2.2/TNoodle-WCA-1.2.2.jar"
      query       = ""
      status_code = "HTTP_301"
    }
  }

  condition {
    path_pattern {
      values = ["/regulations/scrambles/tnoodle/TNoodle-WCA-1.2.2.jar"]
    }
  }

  tags = {
    Name = "tnoodle_redirect"
  }
}

resource "aws_lb_listener_rule" "legacy_results_php_redirect" {
  listener_arn = aws_lb_listener.https.arn
  priority     = 100

  action {
    type = "redirect"

    redirect {
      protocol    = "HTTPS"
      port        = "443"
      host        = "www.worldcubeassociation.org"
      path        = "/results/records"
      query       = "show=mixed"
      status_code = "HTTP_301"
    }
  }

  condition {
    path_pattern {
      values = ["/results/*.php"]
    }
  }
}

resource "aws_lb_listener_rule" "weblate_forward" {
  listener_arn = aws_lb_listener.https.arn
  priority     = 120

  action {
    type             = "forward"
    target_group_arn = local.external_target_group_arns.weblate
  }

  condition {
    host_header {
      values = ["translate.worldcubeassociation.org"]
    }
  }
}

resource "aws_lb_listener_rule" "tnoodle_api_forward" {
  listener_arn = aws_lb_listener.https.arn
  priority     = 1001

  action {
    type             = "forward"
    target_group_arn = local.external_target_group_arns.tnoodle_api
  }

  condition {
    host_header {
      values = ["tnoodle-api.worldcubeassociation.org"]
    }
  }
}

resource "aws_lb_listener_rule" "statistics_api_forward" {
  listener_arn = aws_lb_listener.https.arn
  priority     = 1002

  action {
    type             = "forward"
    target_group_arn = local.external_target_group_arns.statistics_api
  }

  condition {
    host_header {
      values = ["statistics-api.worldcubeassociation.org"]
    }
  }
}

output "lb_security" {
  value = aws_security_group.lb.id
}

output "https_listener" {
  value = aws_lb_listener.https
}

output "http_listener" {
  value = aws_lb_listener.http
}

output "lb" {
  value = aws_lb.this
}
output "rails-production" {
  value = aws_lb_target_group.rails-production
}

output "nextjs-production" {
  value = aws_lb_target_group.nextjs-production
}

output "nextjs_staging" {
  value = aws_lb_target_group.nextjs-staging
}

output "rails_staging" {
  value = aws_lb_target_group.rails-staging
}

output "anycable_production" {
  value = aws_lb_target_group.anycable-production
}

output "anycable_staging" {
  value = aws_lb_target_group.anycable-staging
}

output "rails_staging-api" {
  value = aws_lb_target_group.rails-staging-api
}

output "pma_production" {
  value = aws_lb_target_group.auxiliary
}

output "pma_staging" {
  value = aws_lb_target_group.pma-staging
}

output "mailcatcher" {
  value = aws_lb_target_group.mailcatcher-staging
}
