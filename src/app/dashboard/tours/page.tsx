import { getToursAdmin, seedTours } from "@/app/actions/tours";
import { getUnits } from "@/app/actions/units";
import { getMedia } from "@/app/actions/media";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import ToursDashboard from "@/components/dashboard/tours/ToursDashboard";
import immersiveProject from "../../../../public/lv360/r3/showrooms/livigno/project.json";

export default async function ToursPage() {
  const session = await auth();

  if (!session || session.user.role !== "SUPER_ADMIN") {
    redirect("/dashboard");
  }
  const role = session.user.role as string;

  let [toursList, unitsList, mediaList] = await Promise.all([
    getToursAdmin(),
    getUnits(),
    getMedia()
  ]);

  if (toursList.length === 0) {
    toursList = await seedTours();
  }

  // Serialize models for client consumption (Date objects stringified/handled by Next.js if needed)
  const serializedTours = toursList.map((t) => ({
    id: t.id,
    title: t.title,
    subtitle: t.subtitle || "",
    thumbnailUrl: t.thumbnailUrl,
    type: t.type as "building" | "unit",
    targetUrl: t.targetUrl,
    unitId: t.unitId || "",
    isActive: t.isActive,
    order: t.order,
    createdAt: t.createdAt ? t.createdAt.toISOString() : null,
    unitIdentifier: t.unitIdentifier || null,
    floorName: t.floorName || null,
  }));

  const isSuperAdmin = role === "SUPER_ADMIN";

  const serializedUnits = unitsList
    .filter((u) => {
      if (u.state === "COMMON_AREA") {
        return isSuperAdmin;
      }
      return true;
    })
    .map((u) => ({
      id: u.id,
      identifier: u.identifier,
      floorId: u.floorId,
      tourUrl: u.tourUrl || "",
    }));

  const serializedMedia = mediaList.map((m) => ({
    id: m.id,
    title: m.title,
    url: m.url,
    category: m.category,
  }));

  return (
    <>
      <details className="mb-6 rounded-lg border border-base-300 bg-base-100 p-4" open>
        <summary className="cursor-pointer font-bold">Immersive Visioon · {immersiveProject.tours.length} recorridos instalados</summary>
        <p className="mb-3 mt-2 text-sm">
          Estos enlaces se leen del catálogo del visor público. Los registros editables del CMS se mantienen abajo por separado.
        </p>
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {immersiveProject.tours.map(({ id, name }) => (
            <li key={id}>
              <a className="link link-hover" href={`/recorridos/${encodeURIComponent(id)}`} target="_blank" rel="noopener noreferrer">
                {name} ↗
              </a>
            </li>
          ))}
        </ul>
      </details>
      <ToursDashboard 
      initialTours={serializedTours} 
      units={serializedUnits} 
      media={serializedMedia}
      currentUser={{
        role: role
      }}
      />
    </>
  );
}
