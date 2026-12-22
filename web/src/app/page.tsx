import { Experience } from "@/ui/Experience";
import route from "../../public/data/everest/route.json";
import terrain from "../../public/data/everest/terrain.json";

export default function Page() {
  return <Experience dataUrl="/data/everest" checkpoints={route.checkpoints} imageYear={terrain.imageYear} />;
}
