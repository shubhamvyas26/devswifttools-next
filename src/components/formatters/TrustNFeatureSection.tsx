import { CheckCircle2, Code2, Cpu, Globe, LucideIcon, Maximize2, ShieldCheck } from "lucide-react";

export interface TrustNFeatureSectionProps   {
 featureItems : FeatureItem[];
}

export interface FeatureItem {
  icon: LucideIcon;
  title: string;
  desc: string;
}

export function TrustNFeatureSection({
  featureItems,
}: TrustNFeatureSectionProps) {
  return (<section className="py-24 bg-white dark:bg-slate-950">
        <div className="container mx-auto px-6 max-w-6xl">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-slate-900 dark:text-gray-100 mb-4">
              Built for Modern Development
            </h2>
            <p className="text-slate-600 dark:text-slate-400">Advanced features that streamline your debugging workflow.</p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {featureItems.map((feature) => (
                <FeatureCard
                    key={feature.title}
                    icon={feature.icon}
                    title={feature.title}
                    desc={feature.desc}
                    />
            ))}
            {/* <FeatureCard 
              icon={ShieldCheck}
              title="End-to-End Privacy"
              desc="We never see your data. Processing occurs in-browser using WebWorkers to ensure local isolation."
            />
            <FeatureCard
              icon={Cpu}
              title="Blazing Fast"
              desc="Optimized algorithms handle complex nested structures and large configuration files without lag or browser freezing."
            />
            <FeatureCard 
              icon={Code2}
              title="Clean Output"
              desc="Industry-standard indentation and color-coding makes identifying nested structures effortless."
            />
            <FeatureCard 
              icon={Maximize2}
              title="Smart Minification"
              desc="Strip unnecessary whitespace for production-ready payloads while maintaining valid syntax."
            />
            <FeatureCard 
              icon={Globe}
              title="Browser Native"
              desc="No installation required. Works perfectly across Chrome, Safari, Firefox, and mobile browsers."
            />
            <FeatureCard
              icon={CheckCircle2}
              title="Strict Validation"
              desc="Instantly pinpoint indentation errors, invalid syntax, or malformed structures with precise line indicators."
            /> */}
          </div>
        </div>
      </section>);
}


const FeatureCard = ({ icon: Icon, title, desc }) => (
  <div className="group p-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl transition-all duration-300 hover:shadow-xl hover:shadow-indigo-500/10 hover:-translate-y-1">
    <div className="w-12 h-12 flex items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 mb-6 group-hover:scale-110 transition-transform">
      <Icon size={24} />
    </div>
    <h3 className="text-xl font-bold text-slate-900 dark:text-gray-100 mb-3 tracking-tight">
      {title}
    </h3>
    <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
      {desc}
    </p>
  </div>
);