# superstatic
The purpose of this repo is to serve as a tool for automated setup of infrastructure and configurations necessary to fully realize hosting of a skeleton index.html (containing tags referencing custom stylesheet and script urls) to be served in response to any path requested at any one of multiple custom domains (no 404, all paths are responded to by AWS with index.html and 200). The index.html is the minimalist scaffolding upon which an entire single page application can developed while it is already live. App behavior is infinitely customizable after AWS deployment, by editing client-side javascript code after setup, without needing to redeploy or change anything on AWS. This is about getting something running cheaply and easily, then continuing to edit it in a language you know, executing in a context you are familiar with, with outcomes you can taste and feel.

The hosting is realized through static site hosting via S3 + CloudFront and DNS settings live on Porkbun (nameservers must be porkbun, but registar need not be porkbun).

A separate hostname (`storage_domain`, for example `storage.example.com`) is deployed in the same `./deploy`. It is CloudFront in front of an HTTP API and a Lambda. The Lambda talks to DynamoDB. After deploy you administer it with HTTP requests from client-side JavaScript. You do not send POST requests to the site domains. Those stay GET-only static hosting.



## Layout
```
parent/
  state-and-config/
    config/                  ← user files
      config.json
      porkbun.json
      rootdomains.json       ← optional
    state/                   ← generated
      index.html
      cert-arns.json
  superstatic/               ← this repo
    deploy.sh
    examples/
      state-and-config/      ← copy this folder up one level
      example-loader.js
    …
```



## Setup
The following setup steps assume the following are true:
  - This repository into your AWS cloudshell
  - You have cloudshell open and the working directory is the repo folder (the folder containing this readme)
  - The repo folder is not itself the root directory of your cloudshell (although it is ok for it to be in the root directory)
  - The folder containing the repo folder must not already contain a folder named `state-and-config`, and, by implication, the repo folder must not itself be named  `state-and-config` -  if the repo folder is named  `state-and-config` `./deploy` refuses to run. If another folder is  named  `state-and-config`, it will conflict with the name of the folder we will copy over and edit in the following steps
    
1. Copy the example state-and-config folder next to the repo:
   ```bash
   cp -r examples/state-and-config ../
   ```
2. Edit `../state-and-config/config/config.json`. Make sure that all the domains in the domains array, and `storage_domain`, have their DNS settings editable in a Porkbun account you control, and that they each have API access enabled from the Porkbun dashboard. `storage_domain` must not also be listed in `domains`. `admin_token` is the bearer token for storage; use a long random string with no spaces, commas, or quotes. Make sure that you are able to host the stylesheets and/or scripts, such that they will be accessible at the urls you input.
3.  Edit `../state-and-config/config/porkbun.json` with your API credentials.
4. Optionally edit `../state-and-config/config/rootdomains.json` if you use multi-part public suffixes.
5. From the repo root: `./deploy`
6. Follow instructions output, rerunning step 5 if prompted to do so.
7.  `./deploy` will attempt to make changes within your AWS and Porkbun accounts, automatically setting configurations and setting up infrastructure in order to fully realize hosting of a skeleton index.html (containing your tags referencing your stylesheets and scripts) to be served in response to any path requested at any of the domains listed in `../state-and-config/config/config.json`. It also requests a certificate that includes `storage_domain`, creates the storage stack, and points `storage_domain` at that stack in Porkbun. Once the deployment completes successfully, you can control what requests to the domain(s) actually look like on the client side, by editing the stylesheets and/or javascript files referenced in `../state-and-config/config/config.json`. One approach is to have one or more of the javascript files be a loader that loads other javascript files, as exemplified in `examples/example-loader.js`.

## Storage

`./deploy` creates:

- a DynamoDB table named `{stack_name}-data` with string keys `pk` (partition) and `sk` (sort)
- a Lambda that runs PartiQL and a few admin actions
- an HTTP API in front of that Lambda
- a CloudFront distribution on `storage_domain` (POST/PUT/DELETE are allowed here; they are not allowed on the site domains)
- a Porkbun ALIAS (apex) or CNAME (anything else) from `storage_domain` to that CloudFront distribution

The certificate is requested in `us-east-1` and must match the SPA domains plus `storage_domain` exactly. Adding `storage_domain` to an already-deployed site requests a new certificate. `./deploy` stops after writing the Porkbun validation records. Wait until the certificate is ISSUED, then run `./deploy` again.

Generated `index.html` includes:

```html
<meta name="storage-domain" content="https://storage.example.com">
```

Client JavaScript reads that and calls the storage hostname. Send header `Authorization: Bearer <admin_token>` (or `x-token`).

Health check, no token:

```js
await fetch("https://storage.example.com/")
```

PartiQL (table names with hyphens must be double-quoted):

```js
await fetch("https://storage.example.com/query", {
  method: "POST",
  headers: {
    "Authorization": "Bearer " + adminToken,
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    statement: `INSERT INTO "my-stack-data" VALUE {'pk':'note','sk':'1','text':'hello'}`
  })
})
```

```js
await fetch("https://storage.example.com/query", {
  method: "POST",
  headers: {
    "Authorization": "Bearer " + adminToken,
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    statement: `SELECT * FROM "my-stack-data" WHERE pk = 'note' AND sk = '1'`
  })
})
```

Admin actions, same token, `POST /admin`:

```js
await fetch("https://storage.example.com/admin", {
  method: "POST",
  headers: {
    "Authorization": "Bearer " + adminToken,
    "Content-Type": "application/json"
  },
  body: JSON.stringify({ action: "listTables" })
})
```

`createTable` defaults to string keys `pk` and `sk`. Optional body fields: `pk`, `sk` (omit `sk` for a partition key only), or full `attributeDefinitions` plus `keySchema`. Also `describeTable` and `deleteTable`, each with `tableName`.

Do not `deleteTable` the stack's default table (`{stack_name}-data`). CloudFormation owns that one. Create extra tables for application data.

Only the admin token is accepted. There is no per-user permission language in this deploy. PartiQL here is DynamoDB's subset: key-based reads and writes, no joins and no aggregates.

## Notes

- Generated files live under `state-and-config/state/`, but this is just a cache for temporary files. The logical outcome of running the deploy is not affected if this folder or its contents are removed.
- You can back up the whole `state-and-config` folder independently of the repo and then remove both it and the repo from your cloudshell. If you want to take down the website or redeploy it later, you can download the repo and copy over your backed up state-and-config instead of getting it from the examples folder referenced in the setup above. The scripts in this repo will locate and run on the previously deployed stack which will be referenced by the contents of the state-and-config/config folder.
- `loader_urls` and `style_urls` are each an array; each entry in these arrays  becomes a `<script src="..." defer>` or `<link rel="stylesheet" href="...">` in the head of  generated `index.html` (in order).
