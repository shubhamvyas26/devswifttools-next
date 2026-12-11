---
title: GraphQL
summary: >-
  How GraphQL lets clients ask for exactly the data they need: schemas,
  queries and mutations, resolvers and the N+1 problem, securing and
  caching a GraphQL API, and when REST is the better fit.
status: published
updated: '2026-12-11'
level: intermediate
---

# GraphQL

A public GraphQL API goes down on a Saturday. One client sent a single, valid query: users, each with their friends, each with their friends, nested eight levels deep, each level asking for posts and comments. It asked for billions of objects. Nothing in the server limited how much work one query could request.

GraphQL's strength is that clients choose the shape of the data they get back. That same freedom means the server must defend itself against expensive queries, and must be built to avoid issuing one database query per object. Done well, it's a great fit for apps with many screens over related data.

## One query, exactly the fields needed

![Flowchart: a mobile app posts to /graphql with order(id) { status items { name } }; resolvers fetch from the orders service and the catalogue service; the response is JSON shaped like the query](/diagrams/web-gql/query.svg)

A GraphQL API is defined by a typed **schema**:

```graphql
type Order {
  id: ID!
  status: OrderStatus!
  items: [OrderItem!]!
  customer: Customer!
}

type Query {
  order(id: ID!): Order
}

type Mutation {
  cancelOrder(id: ID!): Order!
}
```

Clients send **queries** naming exactly the fields they want, usually as `POST /graphql`, and get JSON in the same shape. **Mutations** change data, and **subscriptions** push updates, usually over WebSockets or server-sent events.

What that gives you:

- **No over-fetching or under-fetching**: one request for a screen's data, instead of several REST calls or bloated responses. That's most valuable for mobile apps on slow networks.
- **A typed contract**: tools generate TypeScript types and hooks from the schema and your queries (GraphQL Code Generator, Relay, Apollo).
- **Evolving without versions**: add fields freely, mark old ones `@deprecated`, and see from usage data when they're safe to remove.
- **Federation** (Apollo Federation, GraphQL Mesh, WunderGraph Cosmo) composes one graph from many services' schemas.

## Resolvers and the N+1 problem

![Flowchart: 50 orders, each with a customer, with naive resolvers make 1 + 50 customer queries; DataLoader collects ids within one tick, giving 1 + 1 queries using WHERE id IN (…50 ids)](/diagrams/web-gql/nplus1.svg)

Each field is computed by a **resolver** function. Naively, resolving `customer` for each of 50 orders runs 50 separate queries. **DataLoader** (or your server library's equivalent) batches all keys requested in the same tick into one query and caches results within the request. Use it for every relationship field, and check query counts in tests.

## Securing a GraphQL API

Every query is client-written, so limit the work it can ask for:

- **Depth and complexity limits**: assign costs to fields, reject queries over a budget, and cap list sizes with required `first`/`limit` arguments and cursor pagination.
- **Persisted queries** (trusted documents): for your own apps, register allowed queries at build time and accept only their IDs in production. That blocks arbitrary queries entirely.
- **Authorisation in the business layer**, per object and field, not only at the endpoint. Every path to an object must check access.
- Rate-limit by query cost, not just request count. Consider disabling introspection for private APIs.

## Caching and errors

Because most queries are `POST` to one URL, HTTP caches can't help by default. Options: persisted queries sent as `GET` with cache headers, response caching in the server or a GraphQL-aware CDN, and normalised client caches (Apollo Client, Relay, urql) keyed by type and ID. GraphQL responses can contain partial data plus an `errors` array, so clients must check for errors even when the HTTP status is 200.

## GraphQL or REST?

Choose GraphQL for product APIs with many clients and screens over richly related data, especially mobile apps, and with a team ready to run it properly. Choose REST for simple CRUD, public APIs where HTTP caching and simplicity matter, file transfer, and webhooks. Choose gRPC for internal service-to-service calls. Many systems use all three.

## Questions interviewers ask

- **What problem does GraphQL solve?** Clients fetch exactly the data a screen needs in one request, against a typed schema.
- **What is a resolver?** A function that produces the value of one field.
- **What is the N+1 problem in GraphQL and how do you fix it?** One query per related object. Batch with DataLoader.
- **How do you protect a GraphQL API from expensive queries?** Depth and complexity limits, pagination caps, persisted queries and cost-based rate limits.
- **Why is GraphQL harder to cache?** Queries usually go by POST to one URL, so HTTP caches don't apply without persisted GET queries.
- **When would you choose REST over GraphQL?** Simple resources, public APIs relying on HTTP caching, and file uploads or downloads.
