export type ResourceFormat = "PDF" | "Markdown";

export interface Resource {
  id: string;
  title: string;
  description: string;
  file: string; // path under /public
  format: ResourceFormat;
  size: string;
  featured?: boolean;
}

export interface ResourceCollection {
  id: string;
  title: string;
  description: string;
  resources: Resource[];
}

const SD = "/resources";

export const RESOURCE_COLLECTIONS: ResourceCollection[] = [
  {
    id: "system-design",
    title: "System Design",
    description:
      "A complete system design textbook, plus each part as a separate download.",
    resources: [
      {
        id: "sd-complete",
        title: "System Design: The Complete Textbook",
        description: "Every part in one book, from fundamentals to taking a system to production.",
        file: `${SD}/SystemDesign_CompleteTextbook.pdf`,
        format: "PDF",
        size: "10.6 MB",
        featured: true,
      },
      { id: "sd-1", title: "Part 1: Fundamentals", description: "Core concepts, requirements, estimation and trade-offs.", file: `${SD}/SystemDesign_Part1_Fundamentals.pdf`, format: "PDF", size: "983 KB" },
      { id: "sd-2", title: "Part 2: Networking", description: "Protocols, DNS, load balancing and how requests travel.", file: `${SD}/SystemDesign_Part2_Networking.pdf`, format: "PDF", size: "975 KB" },
      { id: "sd-3", title: "Part 3: Infrastructure", description: "Compute, containers, CDNs and the platform underneath.", file: `${SD}/SystemDesign_Part3_Infrastructure.pdf`, format: "PDF", size: "1.1 MB" },
      { id: "sd-4", title: "Part 4: Databases", description: "Storage engines, indexing, replication and sharding.", file: `${SD}/SystemDesign_Part4_Databases.pdf`, format: "PDF", size: "1.2 MB" },
      { id: "sd-5", title: "Part 5: Distributed Systems", description: "Consistency, consensus, clocks and failure models.", file: `${SD}/SystemDesign_Part5_DistributedSystems.pdf`, format: "PDF", size: "971 KB" },
      { id: "sd-6", title: "Part 6: Reliability", description: "Redundancy, failover, retries and graceful degradation.", file: `${SD}/SystemDesign_Part6_Reliability.pdf`, format: "PDF", size: "687 KB" },
      { id: "sd-7", title: "Part 7: Security", description: "Authentication, authorization, encryption and threat models.", file: `${SD}/SystemDesign_Part7_Security.pdf`, format: "PDF", size: "500 KB" },
      { id: "sd-9", title: "Part 9: Observability", description: "Metrics, logs, traces and alerting.", file: `${SD}/SystemDesign_Part9_Observability.pdf`, format: "PDF", size: "466 KB" },
      { id: "sd-10", title: "Part 10: Patterns", description: "Reusable architecture and integration patterns.", file: `${SD}/SystemDesign_Part10_Patterns.pdf`, format: "PDF", size: "406 KB" },
      { id: "sd-11", title: "Part 11: Performance", description: "Latency, throughput, caching and capacity planning.", file: `${SD}/SystemDesign_Part11_Performance.pdf`, format: "PDF", size: "491 KB" },
      { id: "sd-12a", title: "Part 12a: Payments", description: "Case studies: designing payment systems.", file: `${SD}/SystemDesign_Part12a_Payments.pdf`, format: "PDF", size: "1.0 MB" },
      { id: "sd-12b", title: "Part 12b: Contended State", description: "Case studies: inventory, booking and hot keys.", file: `${SD}/SystemDesign_Part12b_ContendedState.pdf`, format: "PDF", size: "714 KB" },
      { id: "sd-12c", title: "Part 12c: Platform Blocks", description: "Case studies: shared platform building blocks.", file: `${SD}/SystemDesign_Part12c_PlatformBlocks.pdf`, format: "PDF", size: "695 KB" },
      { id: "sd-12d", title: "Part 12d: Fan-out & Realtime", description: "Case studies: feeds, notifications and live updates.", file: `${SD}/SystemDesign_Part12d_FanoutRealtime.pdf`, format: "PDF", size: "576 KB" },
      { id: "sd-12e", title: "Part 12e: Data & Media", description: "Case studies: data pipelines, storage and media.", file: `${SD}/SystemDesign_Part12e_DataMedia.pdf`, format: "PDF", size: "540 KB" },
      { id: "sd-12f", title: "Part 12f: Marketplaces", description: "Case studies: matching buyers, sellers and drivers.", file: `${SD}/SystemDesign_Part12f_Marketplaces.pdf`, format: "PDF", size: "562 KB" },
      { id: "sd-12g", title: "Part 12g: Zero to Production", description: "Case study: taking a system from nothing to production.", file: `${SD}/SystemDesign_Part12g_ZeroToProduction.pdf`, format: "PDF", size: "652 KB" },
    ],
  },
  {
    id: "golang",
    title: "Go",
    description: "Go from the basics to the runtime internals, plus a concurrency practice plan.",
    resources: [
      {
        id: "go-internals",
        title: "Go: From Fundamentals to Internals",
        description: "The language, the runtime, the scheduler and the garbage collector.",
        file: `${SD}/Go_From_Fundamentals_to_Internals.pdf`,
        format: "PDF",
        size: "10.8 MB",
        featured: true,
      },
      {
        id: "go-concurrency-roadmap",
        title: "Go Concurrency: 30-Day Roadmap (Go 1.27)",
        description: "62 practice problems, two a day, from your first goroutine to lock-free queues.",
        file: `${SD}/Go_Concurrency_30_Day_Roadmap.md`,
        format: "Markdown",
        size: "57 KB",
      },
    ],
  },
];
