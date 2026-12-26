/**
 * Fiche d'un joueur.
 * a = "vit acc end pas vis tec dri tir loin tete def pied" (notes sur 20, pied D, G ou B)
 *     pour un gardien : "GK réflexes sorties pied-au-ballon D"
 * tr = traits : n = note d'une option, pl = place, k = priorité pour recevoir un jeton de course.
 */
export const P = (slot, num, name, a, tr) => ({ slot, num, name, a: a.split(' '), tr: tr || {} });
