export type Nature = "historique" | "anticipation";

export interface MuseeSalle {
  id: string;
  nom: string;
  description: string;
  icone: string;
}

export interface MuseeInvention {
  id: string;
  annee: number;
  nature: Nature;
  salle_id: string;
  origine: string;
  titre: string;
  acteurs: string[];
  lieu: string;
  resume: string;
  description: string;
  impact: string;
  tags: string[];
  sources?: string[];
}

export interface MuseeExposition {
  id: string;
  titre: string;
  type: "permanente" | "ephemere";
  debut?: string;
  fin?: string;
  inventions: string[];
}

export interface MuseeParcours {
  id: string;
  titre: string;
  duree_min: number;
  public: string;
  inventions: MuseeInvention[];
}

export type AgentId = "analyseur" | "verificateur" | "redacteur" | "synthetiseur";

export interface AgentTrace {
  agent: AgentId;
  nom: string;
  role: string;
  statut: "ok" | "avertissement" | "erreur";
  dureeMs: number;
  resume: string;
  details: string[];
}

export interface DocumentIssue {
  id: string;
  type: "contradiction" | "manquant" | "reel_vs_fiction" | "qualite" | "source";
  gravite: "critique" | "moyenne" | "info";
  titre: string;
  explication: string;
  extrait?: string;
  suggestion: string;
  referenceMuseeId?: string;
}

export interface EditProposal {
  id: string;
  titre: string;
  categorie: "correction" | "reformulation" | "simplification" | "coherence" | "enrichissement";
  original: string;
  propose: string;
  justification: string;
}

export interface StructuredSynthesis {
  titre: string;
  nature: "historique" | "anticipation" | "mixte" | "indeterminee";
  avertissementAnticipation?: string;
  resumeExecutif: string;
  pointsCles: string[];
  entites: {
    dates: string[];
    acteurs: string[];
    lieux: string[];
    motsCles: string[];
  };
  sections: {
    titre: string;
    contenu: string;
  }[];
  scoreQualite: number;
  recommandations: string[];
}

export interface DocAgentRunResult {
  documentOriginal: string;
  documentAmeliore: string;
  reponseAssistant: string;
  natureDetectee: "historique" | "anticipation" | "mixte" | "indeterminee";
  avertissementAnticipation?: string;
  inventionsConsultees: {
    id: string;
    titre: string;
    annee: number;
    nature: Nature;
  }[];
  anomalies: DocumentIssue[];
  propositions: EditProposal[];
  synthese: StructuredSynthesis;
  traces: AgentTrace[];
  dureeTotaleMs: number;
  modele: string;
}

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
  timestamp: string;
}
