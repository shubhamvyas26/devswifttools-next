import React from 'react';
import { LucideIcon } from 'lucide-react';
import { AdditionalInfoItem } from './additionalInfoData';

interface FeatureItemProps {
  icon: LucideIcon;
  title: string;
  description: string;
  iconColor: string;
}

const FeatureItem = ({ icon: Icon, title, description, iconColor }: FeatureItemProps) => (
  <div className="flex gap-5 group transition-all duration-300 py-4">
    <div className={`shrink-0 flex items-center justify-center w-12 h-12 rounded-xl transition-all duration-300
      bg-zinc-100 dark:bg-white/[0.03]
      border border-zinc-200 dark:border-white/[0.05]
      group-hover:scale-105 group-hover:bg-white dark:group-hover:bg-white/[0.07]
      shadow-sm dark:shadow-none ${iconColor}`}>
      <Icon className="h-6 w-6" />
    </div>
    <div className="flex flex-col space-y-1">
      <h3 className="text-lg font-semibold transition-colors
        text-zinc-900 dark:text-gray-100/90
        group-hover:text-blue-600 dark:group-hover:text-white">
        {title}
      </h3>
      <p className="text-sm leading-relaxed text-zinc-600 dark:text-slate-400">
        {description}
      </p>
    </div>
  </div>
);

interface AdditionalInfoProps {
  items: AdditionalInfoItem[];
}

export default function AdditionalInfo({ items }: AdditionalInfoProps) {
  return (
    <div className="w-full p-6 mt-4 border border-slate-200/60 dark:border-white/15 rounded-xl">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-12 gap-y-10">
        {items?.map((item, index) => (
          <FeatureItem
            key={index}
            icon={item.icon}
            iconColor={item.iconColor}
            title={item.title}
            description={item.description}
          />
        ))}
      </div>
    </div>
  );
}
