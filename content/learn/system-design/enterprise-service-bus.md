---
title: Enterprise service bus
summary: >-
  What an enterprise service bus is and what it does (routing, data
  transformation, protocol conversion, orchestration), its promised
  advantages, why many organisations came to see it as a bottleneck,
  and what replaced it.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: intermediate
---
## Smart pipes, and why microservices rejected them

In their 2014 article that defined microservices, James Lewis and Martin Fowler described what they were reacting against: "we've seen many products and approaches that stress putting significant smarts into the communication mechanism itself. A good example of this is the Enterprise Service Bus (ESB), where ESB products often include sophisticated facilities for message routing, choreography, transformation, and applying business rules" ([Lewis and Fowler, *Microservices*](https://martinfowler.com/articles/microservices.html)).

Their alternative had a slogan: "smart endpoints and dumb pipes". Keep the logic in the services, and keep whatever carries messages between them simple. To see why that was a reaction, it helps to see what an ESB does and what it cost.

## What an ESB is

An enterprise service bus is an architectural pattern in which a central software component handles the integration between applications. It:

- **transforms data** from one application's format into another's;
- **handles connectivity** to each application;
- **routes messages** to the right destination;
- **converts protocols**, say from a file drop to a web service;
- **composes requests**, calling several applications to answer one.

The ESB makes these integrations available as services, so a new application can reuse them instead of building its own.

![Diagram: a CRM, an ERP system, a web shop and a billing system each connect to a central enterprise service bus, which performs routing, data transformation, protocol conversion, orchestration and business rules between them](/diagrams/prep/enterprise-service-bus/hub.svg)

## Advantages

In principle, a central ESB standardises communication, messaging and integration across a whole organisation, and simplifies it a great deal:

- **One place for integrations:** an application is connected once, to the bus, rather than separately to every other application.
- **Reuse:** a transformation or connection built once can be used by every team.
- **Applications are shielded from each other's changes:** if a system changes its format, only its mapping on the bus changes.

A correction: some descriptions list "each microservice can adhere to its own availability requirements" and "components can be scaled independently" as ESB advantages. Those are advantages of microservices with simple messaging, the design that replaced the ESB, not of the ESB itself, which is a shared central component.

## Disadvantages

ESBs were deployed successfully in many organisations, but in many others the ESB came to be seen as a bottleneck:

- Changing one integration can break others that share it.
- The bus is a single point of failure that can stop all communication.
- Updates to the bus often affect existing integrations, so every update needs a lot of testing.
- It's centrally managed, usually by one team, so every change waits on that team, and collaboration between teams gets harder.
- Configuration and maintenance are complex.

## What replaced it

Most new systems use a lightweight [message broker](/learn/system-design/message-brokers) or event streaming platform for transport, and put routing decisions, transformations and business rules in the services themselves: Lewis and Fowler's smart endpoints and dumb pipes. Integration logic that must be shared lives in an [API gateway](/learn/system-design/api-gateway) or in a dedicated service owned by one team. ESB-style integration platforms are still used, especially for connecting older enterprise applications that can't be changed.

## Examples

- [Azure Service Bus](https://azure.microsoft.com/products/service-bus), which is mainly a message broker, despite the name
- [IBM App Connect](https://www.ibm.com/products/app-connect)
- [Apache Camel](https://camel.apache.org/), an integration framework often used to build ESB-style routing
- [Red Hat Fuse](https://www.redhat.com/en/technologies/jboss-middleware/fuse)

## Questions interviewers ask

1. **What does an ESB do?** Central routing, transformation, protocol conversion and orchestration between applications.
2. **Why did ESBs fall out of favour?** They centralised logic and ownership, so they became a bottleneck and a single point of failure.
3. **What does "smart endpoints and dumb pipes" mean?** Keep business logic in the services; keep the transport simple.

## Sources

- James Lewis and Martin Fowler, [Microservices](https://martinfowler.com/articles/microservices.html), 2014
