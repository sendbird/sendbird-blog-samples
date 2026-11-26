import { ChatterlyLoader } from "@/components/chatterly/ChatterlyLoader";

// Chatterly's home. The page itself reads no request data, so Next.js prerenders it (the splash
// screen); the chat loads in the browser and shows the sign-in screen or the chats.
export default function Home() {
  return <ChatterlyLoader />;
}
