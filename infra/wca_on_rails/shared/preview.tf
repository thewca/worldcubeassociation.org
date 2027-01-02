locals {
  preview_domain = "preview.worldcubeassociation.org"
}

data "aws_route53_zone" "main" {
  name = "worldcubeassociation.org"
}

resource "aws_acm_certificate" "preview" {
  domain_name       = "*.${local.preview_domain}"
  validation_method = "DNS"

  lifecycle {
    create_before_destroy = true
  }
}

resource "aws_route53_record" "preview_certificate_validation" {
  for_each = { for option in aws_acm_certificate.preview.domain_validation_options : option.domain_name => option }

  zone_id = data.aws_route53_zone.main.zone_id
  name    = each.value.resource_record_name
  type    = each.value.resource_record_type
  records = [each.value.resource_record_value]
  ttl     = 300
}

resource "aws_acm_certificate_validation" "preview" {
  certificate_arn         = aws_acm_certificate.preview.arn
  validation_record_fqdns = [for record in aws_route53_record.preview_certificate_validation : record.fqdn]
}

resource "aws_lb_listener_certificate" "preview" {
  listener_arn    = aws_lb_listener.https.arn
  certificate_arn = aws_acm_certificate_validation.preview.certificate_arn
}

resource "aws_route53_record" "preview_wildcard" {
  zone_id = data.aws_route53_zone.main.zone_id
  name    = "*.${local.preview_domain}"
  type    = "A"

  alias {
    name                   = aws_lb.this.dns_name
    zone_id                = aws_lb.this.zone_id
    evaluate_target_health = false
  }
}

data "archive_file" "preview_cleanup" {
  type        = "zip"
  source_file = "${path.module}/../lambda/preview_cleanup.py"
  output_path = "${path.root}/.terraform/preview_cleanup.zip"
}

resource "aws_lambda_function" "preview_cleanup" {
  function_name    = "${var.name_prefix}-preview-cleanup"
  role             = aws_iam_role.preview_cleanup.arn
  filename         = data.archive_file.preview_cleanup.output_path
  source_code_hash = data.archive_file.preview_cleanup.output_base64sha256
  handler          = "preview_cleanup.handler"
  runtime          = "python3.13"
  timeout          = 60

  environment {
    variables = {
      CLUSTER      = aws_ecs_cluster.this.name
      LISTENER_ARN = aws_lb_listener.https.arn
      MAX_AGE_DAYS = "6"
    }
  }
}

resource "aws_iam_role" "preview_cleanup" {
  name = "${var.name_prefix}-preview-cleanup"
  assume_role_policy = jsonencode({
    Version = "2012-10-17",
    Statement = [{
      Action    = "sts:AssumeRole",
      Effect    = "Allow",
      Principal = { Service = "lambda.amazonaws.com" }
    }]
  })
}

resource "aws_iam_role_policy_attachment" "preview_cleanup_logs" {
  role       = aws_iam_role.preview_cleanup.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
}

locals {
  preview_service_arns      = "arn:aws:ecs:${var.region}:${data.aws_caller_identity.current.account_id}:service/${aws_ecs_cluster.this.name}/nextjs-preview-*"
  preview_target_group_arns = "arn:aws:elasticloadbalancing:${var.region}:${data.aws_caller_identity.current.account_id}:targetgroup/preview-*"
  preview_rule_arns         = replace(aws_lb_listener.https.arn, ":listener/", ":listener-rule/")
}

data "aws_iam_policy_document" "preview_cleanup" {
  statement {
    actions   = ["ecs:ListServices", "elasticloadbalancing:DescribeRules"]
    resources = ["*"]
  }

  statement {
    actions   = ["ecs:DescribeServices", "ecs:DeleteService"]
    resources = [local.preview_service_arns]
  }

  statement {
    actions   = ["elasticloadbalancing:DeleteRule"]
    resources = ["${local.preview_rule_arns}/*"]
  }

  statement {
    actions   = ["elasticloadbalancing:DeleteTargetGroup"]
    resources = [local.preview_target_group_arns]
  }
}

resource "aws_iam_role_policy" "preview_cleanup" {
  role   = aws_iam_role.preview_cleanup.name
  policy = data.aws_iam_policy_document.preview_cleanup.json
}

resource "aws_cloudwatch_event_rule" "preview_cleanup" {
  name                = "${var.name_prefix}-preview-cleanup"
  schedule_expression = "rate(1 day)"
}

resource "aws_cloudwatch_event_target" "preview_cleanup" {
  rule = aws_cloudwatch_event_rule.preview_cleanup.name
  arn  = aws_lambda_function.preview_cleanup.arn
}

resource "aws_lambda_permission" "preview_cleanup" {
  statement_id  = "AllowDailyCleanup"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.preview_cleanup.function_name
  principal     = "events.amazonaws.com"
  source_arn    = aws_cloudwatch_event_rule.preview_cleanup.arn
}

data "aws_iam_policy_document" "github_deploy_preview" {
  statement {
    actions   = ["lambda:InvokeFunction"]
    resources = [aws_lambda_function.preview_cleanup.arn]
  }

  statement {
    actions = [
      "ecs:DescribeTaskDefinition",
      "ecs:RegisterTaskDefinition",
      "elasticloadbalancing:DescribeLoadBalancers",
      "elasticloadbalancing:DescribeListeners",
      "elasticloadbalancing:DescribeTargetGroups",
    ]
    resources = ["*"]
  }

  statement {
    actions = ["iam:PassRole"]
    resources = [
      "arn:aws:iam::${data.aws_caller_identity.current.account_id}:role/${var.name_prefix}-staging-task-execution-role",
      "arn:aws:iam::${data.aws_caller_identity.current.account_id}:role/${var.name_prefix}-staging-nextjs-task-role",
    ]
  }

  statement {
    actions = ["ecs:DescribeServices"]
    resources = [
      local.preview_service_arns,
      "arn:aws:ecs:${var.region}:${data.aws_caller_identity.current.account_id}:service/${aws_ecs_cluster.this.name}/${var.name_prefix}-staging-nextjs",
    ]
  }

  statement {
    actions   = ["ecs:CreateService", "ecs:TagResource"]
    resources = [local.preview_service_arns]
  }

  statement {
    actions   = ["elasticloadbalancing:CreateTargetGroup", "elasticloadbalancing:AddTags"]
    resources = [local.preview_target_group_arns]
  }

  statement {
    actions   = ["elasticloadbalancing:CreateRule", "elasticloadbalancing:AddTags"]
    resources = [aws_lb_listener.https.arn, "${local.preview_rule_arns}/*"]
  }
}

resource "aws_iam_role_policy" "github_deploy_preview" {
  name   = "deploy-preview"
  role   = aws_iam_role.github_deploy["staging"].id
  policy = data.aws_iam_policy_document.github_deploy_preview.json
}
