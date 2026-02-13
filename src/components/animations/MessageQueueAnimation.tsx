"use client";

import { useState, useEffect } from "react";
import { Play, Pause, RotateCcw, Send, Inbox } from "lucide-react";

interface Message {
  id: number;
  from: string;
  to: string;
  content: string;
}

interface Step {
  queue: Message[];
  operation: string;
  currentMessage?: Message;
  processing?: boolean;
  description: string;
}

export default function MessageQueueAnimation() {
  const [steps, setSteps] = useState<Step[]>([]);
  const [currentStep, setCurrentStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    const generatedSteps: Step[] = [];
    const queue: Message[] = [];

    generatedSteps.push({
      queue: [],
      operation: "init",
      description: "Initialize message queue"
    });

    const messages = [
      { from: "ServiceA", to: "ServiceB", content: "Process order #123" },
      { from: "ServiceA", to: "ServiceC", content: "Send email" },
      { from: "ServiceB", to: "ServiceC", content: "Update inventory" },
      { from: "ServiceC", to: "ServiceA", content: "Confirm shipment" },
      { from: "ServiceB", to: "ServiceA", content: "Payment received" }
    ];

    messages.forEach((msg, index) => {
      const message: Message = {
        id: index + 1,
        ...msg
      };

      // Publish message
      queue.push(message);
      generatedSteps.push({
        queue: JSON.parse(JSON.stringify(queue)),
        operation: "publish",
        currentMessage: message,
        description: `${message.from} → Queue: "${message.content}"`
      });

      // Process message
      if (queue.length >= 2 || index === messages.length - 1) {
        const processed = queue.shift()!;
        generatedSteps.push({
          queue: JSON.parse(JSON.stringify(queue)),
          operation: "consume",
          currentMessage: processed,
          processing: true,
          description: `${processed.to} processing: "${processed.content}"`
        });

        generatedSteps.push({
          queue: JSON.parse(JSON.stringify(queue)),
          operation: "ack",
          currentMessage: processed,
          description: `${processed.to} acknowledged message #${processed.id}`
        });
      }
    });

    setSteps(generatedSteps);
  }, []);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isPlaying && currentStep < steps.length - 1) {
      interval = setInterval(() => {
        setCurrentStep(prev => prev + 1);
      }, 1200);
    } else if (currentStep >= steps.length - 1) {
      setIsPlaying(false);
    }
    return () => clearInterval(interval);
  }, [isPlaying, currentStep, steps.length]);

  const handlePlayPause = () => {
    if (currentStep >= steps.length - 1) {
      setCurrentStep(0);
    }
    setIsPlaying(!isPlaying);
  };

  const handleReset = () => {
    setCurrentStep(0);
    setIsPlaying(false);
  };

  if (steps.length === 0) return <div>Loading...</div>;

  const current = steps[currentStep];

  return (
    <div className="space-y-8">
      {/* Code Snippet */}
      <div className="bg-slate-900 dark:bg-slate-950 rounded-xl p-6 border border-slate-700">
        <div className="text-xs text-slate-400 mb-2 font-mono">JavaScript</div>
        <pre className="text-sm text-slate-200 font-mono overflow-x-auto">
{`// Publisher
class MessagePublisher {
  constructor(queue) {
    this.queue = queue;
  }

  publish(message) {
    this.queue.enqueue(message);
    console.log(\`Published: \${message.content}\`);
  }
}

// Consumer
class MessageConsumer {
  constructor(queue, serviceName) {
    this.queue = queue;
    this.serviceName = serviceName;
  }

  async consume() {
    while (true) {
      const message = await this.queue.dequeue();

      if (message.to === this.serviceName) {
        await this.process(message);
        this.acknowledge(message.id);
      }
    }
  }

  async process(message) {
    console.log(\`\${this.serviceName} processing: \${message.content}\`);
    // Process the message
  }

  acknowledge(messageId) {
    console.log(\`ACK: \${messageId}\`);
  }
}

// Usage
const queue = new MessageQueue();
const publisher = new MessagePublisher(queue);
const consumerB = new MessageConsumer(queue, "ServiceB");

publisher.publish({
  from: "ServiceA",
  to: "ServiceB",
  content: "Process order #123"
});`}</pre>
      </div>

      {/* Visualization */}
      <div className="space-y-6">
        {/* Services */}
        <div className="grid grid-cols-3 gap-4">
          {["ServiceA", "ServiceB", "ServiceC"].map(service => (
            <div
              key={service}
              className={`
                p-4 rounded-lg border-2 transition-all duration-300
                ${current.currentMessage &&
                  (current.currentMessage.from === service || current.currentMessage.to === service)
                  ? 'border-teal-500 bg-teal-50 dark:bg-teal-900/20 scale-105'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                }
              `}
            >
              <div className="flex flex-col items-center gap-2">
                {current.currentMessage?.from === service ? (
                  <Send className="w-6 h-6 text-teal-600 dark:text-teal-400" />
                ) : current.currentMessage?.to === service ? (
                  <Inbox className="w-6 h-6 text-teal-600 dark:text-teal-400" />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-700" />
                )}
                <span className="font-bold text-sm text-slate-700 dark:text-slate-300">
                  {service}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Message Queue */}
        <div className="space-y-3">
          <div className="text-center text-sm font-bold text-slate-600 dark:text-slate-400">
            Message Queue
          </div>

          {current.queue.length === 0 ? (
            <div className="p-8 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-lg text-center text-slate-400 dark:text-slate-500">
              Empty Queue
            </div>
          ) : (
            <div className="space-y-2">
              {current.queue.map(message => (
                <div
                  key={message.id}
                  className="p-4 bg-teal-50 dark:bg-teal-900/20 border border-teal-200 dark:border-teal-800 rounded-lg"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-teal-500 text-white flex items-center justify-center font-bold text-sm">
                        {message.id}
                      </div>
                      <div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {message.from} → {message.to}
                        </div>
                        <div className="font-mono text-sm text-slate-700 dark:text-slate-300">
                          {message.content}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Current Operation */}
        {current.currentMessage && current.processing && (
          <div className="p-4 bg-yellow-50 dark:bg-yellow-900/20 border-2 border-yellow-500 rounded-lg">
            <div className="flex items-center gap-3">
              <div className="w-3 h-3 rounded-full bg-yellow-500 animate-pulse" />
              <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                Processing message #{current.currentMessage.id}
              </span>
            </div>
          </div>
        )}

        {/* Description */}
        <div className="text-center">
          <p className="text-lg font-semibold text-slate-700 dark:text-slate-300">
            {current.description}
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Step {currentStep + 1} of {steps.length} | Queue size: {current.queue.length}
          </p>
        </div>

        {/* Controls */}
        <div className="flex items-center justify-center gap-4">
          <button
            onClick={handleReset}
            className="px-4 py-2 bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-lg hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors flex items-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            Reset
          </button>
          <button
            onClick={handlePlayPause}
            className="px-6 py-2 bg-teal-500 text-white rounded-lg hover:bg-teal-600 transition-colors flex items-center gap-2 font-semibold"
          >
            {isPlaying ? (
              <>
                <Pause className="w-4 h-4" />
                Pause
              </>
            ) : (
              <>
                <Play className="w-4 h-4" />
                Play
              </>
            )}
          </button>
        </div>

        {/* Progress Bar */}
        <div className="w-full bg-slate-200 dark:bg-slate-800 rounded-full h-2">
          <div
            className="bg-teal-500 h-2 rounded-full transition-all duration-300"
            style={{ width: `${((currentStep + 1) / steps.length) * 100}%` }}
          />
        </div>
      </div>
    </div>
  );
}
