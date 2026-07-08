// CN = class name, petit outil pour concatener les class 
// class donne par defaut sur un Component + className en props
// + trie les class null / false / undefinied
export default function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}