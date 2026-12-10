import type { ReactNode } from "react";
import { MaquetteStage } from "@/components/maquette/MaquetteStage";
import type { Scene } from "@/components/maquette/shots";
import { Breadcrumbs, type Crumb } from "@/components/ui/Blocks";

interface PageStageProps {
  scene: Scene;
  crumbs: Crumb[];
  title: string;
  lead: ReactNode;
  children?: ReactNode;
}

/** How every main page opens: its title beside the part of the model it is about. */
export function PageStage({ scene, crumbs, title, lead, children }: PageStageProps) {
  return (
    <MaquetteStage scene={scene} size="page" priority>
      <header className="beat beat--page">
        <div className="beat__text">
          <Breadcrumbs items={crumbs} />
          <h1>{title}</h1>
          <p className="beat__lead">{lead}</p>
          {children}
        </div>
      </header>
    </MaquetteStage>
  );
}
