import { Footer } from '@/components/common/Footer'

// The interview board lives in the landing world: same ground, same footer.
export default function InterviewLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="dst">
      {children}
      <Footer />
    </div>
  )
}
