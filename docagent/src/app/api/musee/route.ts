import { NextResponse } from "next/server";
import {
  consulterInvention,
  formaterInventionEnDocument,
  formaterParcoursEnDocument,
  getMuseeApiUrl,
  listerParcours,
  listerSalles,
  obtenirImageInvention,
  rechercherInventions,
} from "@/lib/musee-api";

/**
 * Proxy léger vers l'API du musée (§5) pour charger des fiches/parcours dans DocAgent.
 */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type") || "catalogue";
  const id = searchParams.get("id");
  const q = searchParams.get("q") || undefined;

  try {
    if (type === "invention" && id) {
      const [inv, coverImage] = await Promise.all([
        consulterInvention(id),
        obtenirImageInvention(id),
      ]);
      return NextResponse.json({
        invention: inv,
        coverImage,
        document: formaterInventionEnDocument(inv),
      });
    }

    if (type === "parcours") {
      const parcours = await listerParcours();
      if (id) {
        const found = parcours.find((p) => p.id === id);
        if (!found) {
          return NextResponse.json({ erreur: "Parcours introuvable." }, { status: 404 });
        }
        return NextResponse.json({
          parcours: found,
          document: formaterParcoursEnDocument(found),
        });
      }
      return NextResponse.json({ parcours });
    }

    const [salles, inventions, parcours] = await Promise.all([
      listerSalles(),
      rechercherInventions({ q }),
      listerParcours(),
    ]);

    return NextResponse.json({
      apiUrl: getMuseeApiUrl(),
      connecte: true,
      salles,
      inventions: inventions.map((i) => ({
        id: i.id,
        titre: i.titre,
        annee: i.annee,
        nature: i.nature,
        salle_id: i.salle_id,
      })),
      parcours: parcours.map((p) => ({
        id: p.id,
        titre: p.titre,
        duree_min: p.duree_min,
        public: p.public,
      })),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "API du musée injoignable";
    return NextResponse.json(
      {
        apiUrl: getMuseeApiUrl(),
        connecte: false,
        erreur: message,
        salles: [],
        inventions: [],
        parcours: [],
      },
      { status: 200 },
    );
  }
}
