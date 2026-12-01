#!/usr/bin/env python3
"""
Set CloudFront DNS records in Porkbun.
Run from the repo root.
Reads config from ../state-and-config/config/config.json

SPA domains are pointed at the site CloudFront distribution.
storage_domain is pointed at the storage CloudFront distribution.
"""
import json
import subprocess
import sys
import os

sys.path.insert(0, os.path.dirname(__file__))

from porkbun_utils import (
    load_porkbun_credentials,
    load_root_domains,
    get_domain_and_record_name,
    create_porkbun_dns_record,
    get_existing_records,
    delete_porkbun_dns_record,
    normalize_record_name,
)


def stack_output(stack_name, region, key):
    cmd = (
        f"aws cloudformation describe-stacks --stack-name {stack_name} "
        f"--region {region} "
        f"--query 'Stacks[0].Outputs[?OutputKey==`{key}`].OutputValue' "
        f"--output text"
    )
    result = subprocess.run(cmd, shell=True, capture_output=True, text=True)
    if result.returncode != 0:
        print(result.stderr, file=sys.stderr)
        print(f"Error: could not read stack output {key}", file=sys.stderr)
        sys.exit(1)
    value = result.stdout.strip()
    if not value or value == "None":
        print(f"Error: stack output {key} is empty", file=sys.stderr)
        sys.exit(1)
    return value


def point(creds, root_domains, host, target):
    domain, name = get_domain_and_record_name(host, root_domains)
    record_type = "ALIAS" if name == "" else "CNAME"
    print(f"Processing {host} -> {record_type} {target}")

    existing = get_existing_records(creds, domain)
    conflict = None
    for rec in existing:
        rec_name = normalize_record_name(rec.get("name", ""), domain)
        if rec_name == name and rec.get("type") == record_type:
            conflict = rec
            break

    if conflict:
        if conflict.get("content") == target:
            print("  Already correct, skipping")
            return
        delete_porkbun_dns_record(creds, domain, conflict.get("id"))

    ok = create_porkbun_dns_record(creds, domain, record_type, name, target)
    print(f"  {'Created' if ok else 'FAILED'}")
    if not ok:
        sys.exit(1)


def main():
    creds = load_porkbun_credentials()
    root_domains = load_root_domains()

    with open("../state-and-config/config/config.json") as f:
        config = json.load(f)
    stack_name = config["stack_name"]
    domains = config["domains"]
    region = config.get("region", "us-east-1")
    storage_domain = config.get("storage_domain")
    if not storage_domain:
        print("Error: storage_domain missing from config.json", file=sys.stderr)
        sys.exit(1)

    cf_domain = stack_output(stack_name, region, "CloudFrontDomainName")
    storage_cf = stack_output(stack_name, region, "StorageCloudFrontDomainName")
    print(f"Site CloudFront:    {cf_domain}")
    print(f"Storage CloudFront: {storage_cf}")

    for host in domains:
        if host == storage_domain:
            continue
        point(creds, root_domains, host, cf_domain)

    point(creds, root_domains, storage_domain, storage_cf)


if __name__ == "__main__":
    main()
