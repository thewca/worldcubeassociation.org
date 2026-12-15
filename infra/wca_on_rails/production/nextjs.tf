resource "aws_cloudwatch_log_group" "nextjs" {
  name              = "${var.name_prefix}-next"
  retention_in_days = 30
}

locals {
  payload_database_uri = "mongodb://payload-database-prod.cluster-comp2du1hpno.us-west-2.docdb.amazonaws.com:27017/payload?retryWrites=false"

  nextjs_environment = [
    {
      name  = "WCA_LIVE_SITE"
      value = var.WCA_LIVE_SITE
    },
    {
      name  = "VAULT_ADDR",
      value = var.VAULT_ADDR
    },
    {
      name  = "VAULT_APPLICATION"
      value = "wca-nextjs-production"
    },
    {
      name  = "AWS_REGION"
      value = var.region
    },
    {
      name  = "MEDIA_BUCKET"
      value = aws_s3_bucket.next-media.id
    },
    {
      name  = "MEDIA_BUCKET_CDN"
      value = "https://assets-nextjs.worldcubeassociation.org"
    },
    {
      name  = "OIDC_ISSUER"
      value = "https://www.worldcubeassociation.org/"
    },
    {
      name  = "NEW_RELIC_APP_NAME"
      value = "next-js-production"
    },
    {
      name  = "DATABASE_URI"
      value = local.payload_database_uri
    },
    {
      name  = "WCA_BACKEND_API_URL"
      value = "http://rails.local:3000/api/"
    },
    {
      name  = "WCA_FRONTEND_API_URL"
      value = "https://www.worldcubeassociation.org/api/"
    },
    {
      name  = "WEBLATE_URL"
      value = "http://weblate.internal:8080"
    },
    {
      name  = "PROPRIETARY_FONT"
      value = "TTNormsPro"
    },
    {
      name  = "BETTER_AUTH_URL"
      value = var.ROOT_URL
    },
    {
      name  = "TASK_ROLE",
      value = aws_iam_role.nextjs_role.name
    },
    {
      name  = "REDIS_URL"
      value = "redis://${aws_elasticache_replication_group.cache.primary_endpoint_address}:6379"
    },
    {
      # nextjs-turbo-redis-cache verifies `notify-keyspace-events` via CONFIG GET on startup, which ElastiCache blocks.
      #   The setting itself is applied through the `valkey8allkeyslfu` parameter group in shared/redis.tf instead.
      name  = "SKIP_KEYSPACE_CONFIG_CHECK"
      value = "true"
    }
  ]
}

resource "aws_iam_role" "nextjs_role" {
  name               = "${var.name_prefix}-nextjs-task-role"
  assume_role_policy = data.aws_iam_policy_document.task_assume_role_policy.json
}

data "aws_iam_policy_document" "nextjs_task_policy" {
  statement {
    actions = [
      "ssmmessages:CreateControlChannel",
      "ssmmessages:CreateDataChannel",
      "ssmmessages:OpenControlChannel",
      "ssmmessages:OpenDataChannel",
      "rds-db:connect",
      "sts:GetCallerIdentity"
    ]

    resources = ["*"]
  }

  statement {
    actions = [
      "s3:*",
    ]

    resources = [aws_s3_bucket.next-media.arn,
      "${aws_s3_bucket.next-media.arn}/*",
      aws_s3_bucket.assets.arn,
    "${aws_s3_bucket.assets.arn}/*", ]
  }
}

resource "aws_iam_role_policy" "nextjs_task_policy" {
  role   = aws_iam_role.nextjs_role.name
  policy = data.aws_iam_policy_document.nextjs_task_policy.json
}

resource "aws_ecs_task_definition" "nextjs" {
  family = "nextjs-production"

  network_mode             = "awsvpc"
  requires_compatibilities = ["EC2"]

  # We configure the roles to allow `aws ecs execute-command` into a task
  execution_role_arn = aws_iam_role.task_execution_role.arn
  task_role_arn      = aws_iam_role.nextjs_role.arn

  memory = "3850"

  runtime_platform {
    cpu_architecture        = "ARM64"
    operating_system_family = "LINUX"
  }

  container_definitions = jsonencode([
    {
      name   = "nextjs-production"
      image  = "${var.shared.next_repository_url}:nextjs-production-arm64"
      cpu    = 1024
      memory = 3850
      portMappings = [
        {
          # The hostPort is automatically set for awsvpc network mode,
          # see https://docs.aws.amazon.com/AmazonECS/latest/APIReference/API_PortMapping.html#ECS-Type-PortMapping-hostPort
          containerPort = 3000
          protocol      = "tcp"
        },
      ]
      logConfiguration = {
        logDriver = "awslogs"
        options = {
          awslogs-group         = aws_cloudwatch_log_group.nextjs.name
          awslogs-region        = var.region
          awslogs-stream-prefix = var.name_prefix
        }
      }
      environment = local.nextjs_environment
    }
  ])

  tags = {
    Name = "${var.name_prefix}-nextjs"
  }
}

data "aws_ecs_task_definition" "nextjs" {
  task_definition = aws_ecs_task_definition.nextjs.family
}

resource "aws_ecs_service" "nextjs" {
  name    = "${var.name_prefix}-nextjs-production"
  cluster = var.shared.ecs_cluster.id
  # During deployment a new task revision is created with modified
  # container image, so we want use data.aws_ecs_task_definition to
  # always point to the active task definition
  task_definition                    = data.aws_ecs_task_definition.nextjs.arn
  desired_count                      = 3
  scheduling_strategy                = "REPLICA"
  deployment_maximum_percent         = 200
  deployment_minimum_healthy_percent = 100
  health_check_grace_period_seconds  = 60

  capacity_provider_strategy {
    capacity_provider = var.shared.m8g_capacity_provider.name
    weight            = 1
  }

  deployment_circuit_breaker {
    enable   = true
    rollback = true
  }

  enable_execute_command = true

  ordered_placement_strategy {
    type  = "spread"
    field = "attribute:ecs.availability-zone"
  }

  ordered_placement_strategy {
    type  = "binpack"
    field = "memory"
  }

  load_balancer {
    target_group_arn = var.shared.nextjs-production.arn
    container_name   = "nextjs-production"
    container_port   = 3000
  }

  service_connect_configuration {
    enabled   = true
    namespace = aws_service_discovery_private_dns_namespace.this.name
  }

  network_configuration {
    security_groups = [var.shared.cluster_security.id]
    subnets         = var.shared.private_subnets[*].id
  }
  tags = {
    Name = var.name_prefix
  }

  lifecycle {
    # The desired count is modified by Application Auto Scaling
    ignore_changes = [desired_count]
  }
}

resource "aws_appautoscaling_target" "nextjs" {
  service_namespace  = "ecs"
  resource_id        = "service/${var.shared.ecs_cluster.name}/${aws_ecs_service.nextjs.name}"
  scalable_dimension = "ecs:service:DesiredCount"
  min_capacity       = 3
  max_capacity       = 20
}

resource "aws_appautoscaling_policy" "nextjs_cpu" {
  name               = "${var.name_prefix}-nextjs-cpu"
  policy_type        = "TargetTrackingScaling"
  service_namespace  = aws_appautoscaling_target.nextjs.service_namespace
  resource_id        = aws_appautoscaling_target.nextjs.resource_id
  scalable_dimension = aws_appautoscaling_target.nextjs.scalable_dimension

  target_tracking_scaling_policy_configuration {
    predefined_metric_specification {
      predefined_metric_type = "ECSServiceAverageCPUUtilization"
    }
    target_value       = 50
    scale_out_cooldown = 180
    scale_in_cooldown  = 300
  }
}
