import os
import time

import boto3

ecs = boto3.client("ecs")
elbv2 = boto3.client("elbv2")

CLUSTER = os.environ["CLUSTER"]
LISTENER_ARN = os.environ["LISTENER_ARN"]
MAX_AGE_SECONDS = int(os.environ["MAX_AGE_DAYS"]) * 24 * 60 * 60
SERVICE_PREFIX = "nextjs-preview-"


def listener_rules():
    rules, marker = [], None
    while True:
        page = elbv2.describe_rules(ListenerArn=LISTENER_ARN, **({"Marker": marker} if marker else {}))
        rules += page["Rules"]
        marker = page.get("NextMarker")
        if not marker:
            return rules


def preview_services():
    arns = [
        arn
        for page in ecs.get_paginator("list_services").paginate(cluster=CLUSTER)
        for arn in page["serviceArns"]
        if arn.split("/")[-1].startswith(SERVICE_PREFIX)
    ]
    for i in range(0, len(arns), 10):
        yield from ecs.describe_services(cluster=CLUSTER, services=arns[i:i + 10], include=["TAGS"])["services"]


def should_delete(service, pr):
    tags = {tag["key"]: tag["value"] for tag in service.get("tags", [])}
    expired = time.time() - service["createdAt"].timestamp() > MAX_AGE_SECONDS
    return expired or (pr is not None and tags.get("preview-pr") == str(pr))


def delete(service, rules):
    target_group_arn = service["loadBalancers"][0]["targetGroupArn"]
    for rule in rules:
        if any(action.get("TargetGroupArn") == target_group_arn for action in rule["Actions"]):
            elbv2.delete_rule(RuleArn=rule["RuleArn"])
    ecs.delete_service(cluster=CLUSTER, service=service["serviceName"], force=True)
    elbv2.delete_target_group(TargetGroupArn=target_group_arn)


def handler(event, _context):
    pr = (event or {}).get("pr")
    doomed = [s for s in preview_services() if s["status"] == "ACTIVE" and should_delete(s, pr)]
    rules = listener_rules() if doomed else []
    for service in doomed:
        delete(service, rules)
    return {"deleted": [s["serviceName"] for s in doomed]}
