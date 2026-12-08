import { ArrowRight } from "lucide-react";
import Link from '@/components/common/Link';

export interface FooterSectionProps {
    routeTo: string;
}

export const FooterSection = ({ routeTo }: FooterSectionProps) => {
    return (
        <footer className="py-20">
        <div className="container mx-auto px-6 max-w-5xl">
          <div className="relative overflow-hidden bg-slate-900 rounded-[2.5rem] p-12 md:p-20 text-center">
            {/* Decorative Background Circles */}
            <div className="absolute top-0 right-0 -translate-y-1/2 translate-x-1/2 w-96 h-96 bg-indigo-600/20 blur-3xl rounded-full" />
            <div className="absolute bottom-0 left-0 translate-y-1/2 -translate-x-1/2 w-96 h-96 bg-purple-600/20 blur-3xl rounded-full" />

            <h2 className="text-4xl md:text-5xl font-bold text-white mb-6 relative z-10">
              Ready to Clean Your Data?
            </h2>
            <p className="text-slate-400 text-lg mb-10 max-w-2xl mx-auto relative z-10">
              Join thousands of developers using our suite of tools every day. 
              No distractions, just performance.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 relative z-10">
              <Link href={routeTo} className="group flex items-center gap-2 px-10 py-5 bg-white text-slate-950 font-black rounded-2xl hover:bg-indigo-50 transition-all">
                Get Started Now
                <ArrowRight className="group-hover:translate-x-1 transition-transform" />
              </Link>
            </div>
            
            <p className="mt-12 text-slate-500 text-sm font-medium">
              Trusted by developers from top tech companies worldwide.
            </p>
          </div>
        </div>
      </footer>
    );
}