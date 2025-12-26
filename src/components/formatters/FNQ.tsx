import { HelpCircle, ChevronRight } from "lucide-react";

export interface FNQProps   {
 faqs : QNA[];
}

export interface QNA {
  question: string;
    answer: string;
}

export function FAQSection({
  faqs,
}: FNQProps) {
  return (
          <section className="py-24 bg-slate-100 dark:bg-slate-900/50">
        <div className="container mx-auto px-6 max-w-4xl">
          <div className="flex items-center gap-3 mb-12">
            <div className="p-2 bg-indigo-600 rounded-lg text-white">
              <HelpCircle size={24} />
            </div>
            <h2 className="text-3xl font-bold text-slate-900 dark:text-gray-100">Expert FAQ</h2>
          </div>

          <div className="space-y-4">
            {faqs.map((faq, i) => (
              <details key={i} className="group bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden transition-all">
                <summary className="flex items-center justify-between p-6 cursor-pointer font-bold text-lg text-slate-900 dark:text-gray-100 list-none group-open:bg-indigo-50/50 dark:group-open:bg-indigo-900/10">
                  {faq.question}
                  <ChevronRight className="w-5 h-5 transition-transform group-open:rotate-90 text-slate-400" />
                </summary>
                <div className="p-6 pt-0 mt-4 text-slate-600 dark:text-slate-400">
                  <p className="leading-relaxed">{faq.answer}</p>
                </div>
              </details>
            ))}
          </div>
        </div>
      </section>
  );
}