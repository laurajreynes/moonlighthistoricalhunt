import HistoricalHunt from './components/historical-hunt'

// What shows when the hunt's link is texted or posted. The picture is app/opengraph-image.png.
const shareTitle = "Moonlight's Black Mountain Historical Hunt";
const shareText = "A GPS scavenger hunt through the history of Black Mountain and Montreat. 8 stops, from Moonlight Mountain Escape.";

export const metadata = {
  openGraph: {
    title: shareTitle,
    description: shareText,
    url: "/",
    siteName: "Moonlight Mountain Escape",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: shareTitle,
    description: shareText,
  },
};

export default function Home() {
  return <HistoricalHunt />
}
