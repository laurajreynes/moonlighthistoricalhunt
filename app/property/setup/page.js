import SpotSaver from '../../components/spot-saver'

// A helper for Laura, not for guests: stand at each hunt stop and save its exact spot.
export const metadata = {
  title: "Save the hunt spots | Moonlight Mountain Escape",
  description: "Save the exact spot of each stop on the Moonlight Scavenger Hunt.",
  robots: { index: false, follow: false },
};

export default function SpotSaverPage() {
  return <SpotSaver />
}
