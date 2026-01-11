// Popular companies with logos for autocomplete
// Logos are from public CDNs for now

export interface Company {
  name: string
  logo: string
  category: 'tech' | 'finance' | 'consulting' | 'product' | 'other'
}

export const COMPANIES: Company[] = [
  // Tech Giants (FAANG+)
  { name: 'Google', logo: 'https://logo.clearbit.com/google.com', category: 'tech' },
  { name: 'Meta', logo: 'https://logo.clearbit.com/meta.com', category: 'tech' },
  { name: 'Amazon', logo: 'https://logo.clearbit.com/amazon.com', category: 'tech' },
  { name: 'Apple', logo: 'https://logo.clearbit.com/apple.com', category: 'tech' },
  { name: 'Netflix', logo: 'https://logo.clearbit.com/netflix.com', category: 'tech' },
  { name: 'Microsoft', logo: 'https://logo.clearbit.com/microsoft.com', category: 'tech' },

  // Tech Companies
  { name: 'Uber', logo: 'https://logo.clearbit.com/uber.com', category: 'tech' },
  { name: 'Airbnb', logo: 'https://logo.clearbit.com/airbnb.com', category: 'tech' },
  { name: 'Twitter (X)', logo: 'https://logo.clearbit.com/twitter.com', category: 'tech' },
  { name: 'LinkedIn', logo: 'https://logo.clearbit.com/linkedin.com', category: 'tech' },
  { name: 'Salesforce', logo: 'https://logo.clearbit.com/salesforce.com', category: 'tech' },
  { name: 'Oracle', logo: 'https://logo.clearbit.com/oracle.com', category: 'tech' },
  { name: 'Adobe', logo: 'https://logo.clearbit.com/adobe.com', category: 'tech' },
  { name: 'Atlassian', logo: 'https://logo.clearbit.com/atlassian.com', category: 'tech' },
  { name: 'Dropbox', logo: 'https://logo.clearbit.com/dropbox.com', category: 'tech' },
  { name: 'Spotify', logo: 'https://logo.clearbit.com/spotify.com', category: 'tech' },
  { name: 'Snap', logo: 'https://logo.clearbit.com/snap.com', category: 'tech' },
  { name: 'Pinterest', logo: 'https://logo.clearbit.com/pinterest.com', category: 'tech' },
  { name: 'Reddit', logo: 'https://logo.clearbit.com/reddit.com', category: 'tech' },
  { name: 'Stripe', logo: 'https://logo.clearbit.com/stripe.com', category: 'tech' },
  { name: 'Square', logo: 'https://logo.clearbit.com/squareup.com', category: 'tech' },
  { name: 'PayPal', logo: 'https://logo.clearbit.com/paypal.com', category: 'tech' },
  { name: 'Coinbase', logo: 'https://logo.clearbit.com/coinbase.com', category: 'tech' },
  { name: 'Robinhood', logo: 'https://logo.clearbit.com/robinhood.com', category: 'tech' },
  { name: 'DoorDash', logo: 'https://logo.clearbit.com/doordash.com', category: 'tech' },
  { name: 'Instacart', logo: 'https://logo.clearbit.com/instacart.com', category: 'tech' },
  { name: 'Lyft', logo: 'https://logo.clearbit.com/lyft.com', category: 'tech' },
  { name: 'Zoom', logo: 'https://logo.clearbit.com/zoom.us', category: 'tech' },
  { name: 'Slack', logo: 'https://logo.clearbit.com/slack.com', category: 'tech' },
  { name: 'Twilio', logo: 'https://logo.clearbit.com/twilio.com', category: 'tech' },
  { name: 'MongoDB', logo: 'https://logo.clearbit.com/mongodb.com', category: 'tech' },
  { name: 'Databricks', logo: 'https://logo.clearbit.com/databricks.com', category: 'tech' },
  { name: 'Snowflake', logo: 'https://logo.clearbit.com/snowflake.com', category: 'tech' },
  { name: 'Palantir', logo: 'https://logo.clearbit.com/palantir.com', category: 'tech' },

  // Indian Tech Companies
  { name: 'Flipkart', logo: 'https://logo.clearbit.com/flipkart.com', category: 'tech' },
  { name: 'Swiggy', logo: 'https://logo.clearbit.com/swiggy.com', category: 'tech' },
  { name: 'Zomato', logo: 'https://logo.clearbit.com/zomato.com', category: 'tech' },
  { name: 'Paytm', logo: 'https://logo.clearbit.com/paytm.com', category: 'tech' },
  { name: 'PhonePe', logo: 'https://logo.clearbit.com/phonepe.com', category: 'tech' },
  { name: 'CRED', logo: 'https://logo.clearbit.com/cred.club', category: 'tech' },
  { name: 'Razorpay', logo: 'https://logo.clearbit.com/razorpay.com', category: 'tech' },
  { name: 'Ola', logo: 'https://logo.clearbit.com/olacabs.com', category: 'tech' },
  { name: 'Byju\'s', logo: 'https://logo.clearbit.com/byjus.com', category: 'tech' },
  { name: 'Freshworks', logo: 'https://logo.clearbit.com/freshworks.com', category: 'tech' },
  { name: 'Zoho', logo: 'https://logo.clearbit.com/zoho.com', category: 'tech' },
  { name: 'Infosys', logo: 'https://logo.clearbit.com/infosys.com', category: 'tech' },
  { name: 'TCS', logo: 'https://logo.clearbit.com/tcs.com', category: 'tech' },
  { name: 'Wipro', logo: 'https://logo.clearbit.com/wipro.com', category: 'tech' },

  // Finance
  { name: 'Goldman Sachs', logo: 'https://logo.clearbit.com/goldmansachs.com', category: 'finance' },
  { name: 'Morgan Stanley', logo: 'https://logo.clearbit.com/morganstanley.com', category: 'finance' },
  { name: 'JP Morgan', logo: 'https://logo.clearbit.com/jpmorgan.com', category: 'finance' },
  { name: 'Bank of America', logo: 'https://logo.clearbit.com/bankofamerica.com', category: 'finance' },
  { name: 'Citigroup', logo: 'https://logo.clearbit.com/citi.com', category: 'finance' },
  { name: 'Wells Fargo', logo: 'https://logo.clearbit.com/wellsfargo.com', category: 'finance' },
  { name: 'BlackRock', logo: 'https://logo.clearbit.com/blackrock.com', category: 'finance' },
  { name: 'Vanguard', logo: 'https://logo.clearbit.com/vanguard.com', category: 'finance' },
  { name: 'Fidelity', logo: 'https://logo.clearbit.com/fidelity.com', category: 'finance' },
  { name: 'Charles Schwab', logo: 'https://logo.clearbit.com/schwab.com', category: 'finance' },

  // Consulting
  { name: 'McKinsey', logo: 'https://logo.clearbit.com/mckinsey.com', category: 'consulting' },
  { name: 'BCG', logo: 'https://logo.clearbit.com/bcg.com', category: 'consulting' },
  { name: 'Bain', logo: 'https://logo.clearbit.com/bain.com', category: 'consulting' },
  { name: 'Deloitte', logo: 'https://logo.clearbit.com/deloitte.com', category: 'consulting' },
  { name: 'PwC', logo: 'https://logo.clearbit.com/pwc.com', category: 'consulting' },
  { name: 'EY', logo: 'https://logo.clearbit.com/ey.com', category: 'consulting' },
  { name: 'KPMG', logo: 'https://logo.clearbit.com/kpmg.com', category: 'consulting' },
  { name: 'Accenture', logo: 'https://logo.clearbit.com/accenture.com', category: 'consulting' },

  // Product Companies
  { name: 'Tesla', logo: 'https://logo.clearbit.com/tesla.com', category: 'product' },
  { name: 'SpaceX', logo: 'https://logo.clearbit.com/spacex.com', category: 'product' },
  { name: 'IBM', logo: 'https://logo.clearbit.com/ibm.com', category: 'tech' },
  { name: 'Intel', logo: 'https://logo.clearbit.com/intel.com', category: 'tech' },
  { name: 'Nvidia', logo: 'https://logo.clearbit.com/nvidia.com', category: 'tech' },
  { name: 'AMD', logo: 'https://logo.clearbit.com/amd.com', category: 'tech' },
  { name: 'Qualcomm', logo: 'https://logo.clearbit.com/qualcomm.com', category: 'tech' },
  { name: 'Samsung', logo: 'https://logo.clearbit.com/samsung.com', category: 'tech' },
  { name: 'Sony', logo: 'https://logo.clearbit.com/sony.com', category: 'product' },
  { name: 'Nintendo', logo: 'https://logo.clearbit.com/nintendo.com', category: 'product' },

  // E-commerce
  { name: 'Shopify', logo: 'https://logo.clearbit.com/shopify.com', category: 'tech' },
  { name: 'eBay', logo: 'https://logo.clearbit.com/ebay.com', category: 'tech' },
  { name: 'Etsy', logo: 'https://logo.clearbit.com/etsy.com', category: 'tech' },
  { name: 'Alibaba', logo: 'https://logo.clearbit.com/alibaba.com', category: 'tech' },
  { name: 'Walmart', logo: 'https://logo.clearbit.com/walmart.com', category: 'product' },
  { name: 'Target', logo: 'https://logo.clearbit.com/target.com', category: 'product' },

  // Other Notable Companies
  { name: 'GitHub', logo: 'https://logo.clearbit.com/github.com', category: 'tech' },
  { name: 'GitLab', logo: 'https://logo.clearbit.com/gitlab.com', category: 'tech' },
  { name: 'Figma', logo: 'https://logo.clearbit.com/figma.com', category: 'tech' },
  { name: 'Notion', logo: 'https://logo.clearbit.com/notion.so', category: 'tech' },
  { name: 'Airtable', logo: 'https://logo.clearbit.com/airtable.com', category: 'tech' },
  { name: 'Asana', logo: 'https://logo.clearbit.com/asana.com', category: 'tech' },
  { name: 'Monday.com', logo: 'https://logo.clearbit.com/monday.com', category: 'tech' },
  { name: 'Canva', logo: 'https://logo.clearbit.com/canva.com', category: 'tech' },
  { name: 'Unity', logo: 'https://logo.clearbit.com/unity.com', category: 'tech' },
  { name: 'Epic Games', logo: 'https://logo.clearbit.com/epicgames.com', category: 'tech' },
  { name: 'Roblox', logo: 'https://logo.clearbit.com/roblox.com', category: 'tech' },
  { name: 'Discord', logo: 'https://logo.clearbit.com/discord.com', category: 'tech' },
  { name: 'Twitch', logo: 'https://logo.clearbit.com/twitch.tv', category: 'tech' },
]

// Function to search companies
export function searchCompanies(query: string): Company[] {
  if (!query) return COMPANIES.slice(0, 10)

  const lowerQuery = query.toLowerCase()
  return COMPANIES
    .filter(company => company.name.toLowerCase().includes(lowerQuery))
    .slice(0, 10)
}

// Function to get company by name
export function getCompanyByName(name: string): Company | undefined {
  return COMPANIES.find(company => company.name.toLowerCase() === name.toLowerCase())
}

// Categories for topic filtering
export const TOPIC_CATEGORIES = [
  { value: 'it', label: 'Information Technology', icon: '💻' },
  { value: 'finance', label: 'Finance & Banking', icon: '💰' },
  { value: 'consulting', label: 'Consulting', icon: '📊' },
  { value: 'product', label: 'Product Management', icon: '📦' },
  { value: 'design', label: 'Design & UX', icon: '🎨' },
  { value: 'marketing', label: 'Marketing', icon: '📢' },
  { value: 'other', label: 'Other', icon: '🔧' },
] as const

export type TopicCategory = typeof TOPIC_CATEGORIES[number]['value']
