import registry from './data/personagens.json';

/**
 * Elenco fixo (src/data/personagens.json): aparência p/ rig `Character` e
 * Open Peeps + voz por engine (edge/piper/kokoro). Fonte única consumida
 * por Tableau (figuras/peeps), CharacterDemo e tools/prep.py (speaker).
 */
export type Aparencia = {
  pele: string;
  cabelo: string;
  estiloCabelo: 'long' | 'short' | 'bun' | 'cap' | 'pigtails';
  roupa: string;
  calca: string;
};
export type Personagem = {
  nome: string;
  papel: string;
  /** coerência obrigatória: sexo condiz com a voz; barba só em homem */
  sexo: 'f' | 'm';
  idade: 'crianca' | 'jovem' | 'adulto' | 'idoso';
  barba: boolean;
  visual?: {vestido?: boolean; gato?: boolean};
  aparencia: Aparencia;
  peep?: {body: string; head: string; face: string};
  voz: {edge: string; piper: string; kokoro: string};
};

export const PERSONAGENS = (registry as unknown as {personagens: Record<string, Personagem>}).personagens;

export function getPersonagem(id: string): Personagem | undefined {
  return PERSONAGENS[id.toLowerCase()];
}

/** Casa por nome de cena ("Sr. Almeida", "Dona Marta"...) ou id ("almeida"). */
export function personagemByName(name: string): {id: string; p: Personagem} | undefined {
  const n = name.toLowerCase();
  for (const [id, p] of Object.entries(PERSONAGENS)) {
    if (n.includes(id) || n.includes(p.nome.toLowerCase())) return {id, p};
  }
  return undefined;
}

export type PeepPreset = {body: string; head: string; face: string; skin: string; top: string; hair: string};
export function peepPresetOf(p: Personagem): PeepPreset {
  return {body: p.peep?.body ?? '', head: p.peep?.head ?? 'Cat', face: p.peep?.face ?? 'Smile', skin: p.aparencia.pele, top: p.aparencia.roupa, hair: p.aparencia.cabelo};
}
