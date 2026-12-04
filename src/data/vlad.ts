// Conceptos de Vladimir y fundamentos generales, escritos para este proyecto.
// Formato: [título, regla, categoría, nivel]
export type SeedRow = [string, string, string, 1 | 2 | 3]

export const VLAD_CONCEPTS: SeedRow[] = [
  ['Tu recurso es la vida', 'Vlad no usa maná: cada habilidad cuesta vida o se cura con ella. Tradea cuando el rival acaba de gastar maná o habilidades clave, no cuando las tiene todas.', 'Vladimir', 1],
  ['Q potenciada (barra roja)', 'Mira la barra bajo tu vida: al llenarse, la siguiente Q pega y cura mucho más y te da velocidad. Guárdala para el campeón rival, no la gastes en un minion salvo para asegurar oro importante.', 'Vladimir', 1],
  ['Last hit con Q', 'Usa la Q para asegurar minions que se te escapan y para recuperar vida en línea. Si el rival está en rango y la Q va potenciada, prioriza pegarle a él.', 'Vladimir', 1],
  ['Charco (W) es tu Flash defensivo', 'La W te hace intargeteable unos segundos pero cuesta vida. Úsala para esquivar el CC o el golpe clave del rival, no al primer daño que recibas.', 'Vladimir', 1],
  ['Cargar la E', 'Mantener la E carga más daño y alcance. Suéltala antes si te van a interrumpir o si el rival se sale de rango; cargada a tope es tu mejor herramienta de waveclear.', 'Vladimir', 1],
  ['Orden de habilidades', 'Por defecto Q al máximo primero, luego E y W la última. Solo cambia si el matchup o tu build lo piden claramente.', 'Vladimir', 1],
  ['Eres de escalado', 'Antes del nivel 6 y del primer ítem eres débil. Tu objetivo early es farmear seguro y no regalar kills: el tiempo juega a tu favor.', 'Vladimir', 1],
  ['Ventanas de poder', 'Reconoce tus picos: nivel 6 (R), primer ítem completo, nivel 9 (Q al máximo), dos ítems. Busca pelear justo al alcanzar un pico, no un minuto antes.', 'Vladimir', 2],
  ['La R amplifica todo', 'Tu ulti hace que los rivales reciban más daño y explota tras unos segundos curándote por cada campeón golpeado. Ábrela al inicio del combo para que todo tu daño posterior pegue más.', 'Vladimir', 2],
  ['Combo base de all-in', 'R para amplificar → E → Q (potenciada si puedes) → ignite si aplica. Guarda la W para la respuesta del rival o para salir.', 'Vladimir', 2],
  ['Melee vs rango', 'Contra melees castiga con Q cada vez que vayan al minion. Contra rangos acepta perder algo de farm temprano: no regales vida intentando cada minion.', 'Vladimir', 2],
  ['Hechizos según matchup', 'Revisa la hoja de matchups antes de la partida: ignite si puedes ganar el all-in, ghost o TP si es un matchup de aguantar y escalar.', 'Vladimir', 1],
  ['Charco para quitar aggro', 'Si te pega la torre durante un dive, la W corta el foco de la torre. Planea el dive contando con ello, no lo uses antes de entrar.', 'Vladimir', 3],
  ['Esquivar ultis con charco', 'Aprende qué ultis puedes anular con la W (las que marcan o tardan en impactar). Guardar la W para esa ulti gana más peleas que usarla para un poco de daño.', 'Vladimir', 3],
  ['Teamfight: entra el último', 'No abras la pelea. Espera a que el rival gaste su CC, entra desde un flanco y busca R a 3 o más campeones. La W es para sobrevivir a la respuesta.', 'Vladimir', 2],
  ['Flash + R/E en peleas', 'Con varios rivales juntos, Flash para meter R y E cargada sobre el grupo puede ganar la pelea sola. Úsalo cuando tengas la W lista para salir.', 'Vladimir', 3],
  ['Empujar con E tras el pico', 'Cuando tu E ya limpia la oleada, empuja rápido y usa el tiempo para farmear la jungla cercana, moverte con tu jungla o tomar visión.', 'Vladimir', 2],
  ['Split push en late', 'Si tu equipo puede aguantar sin ti, presiona una línea lateral: pocos campeones te ganan 1v1 con ítems. Ten visión y retírate si desaparecen varios rivales.', 'Vladimir', 3],
]

export const FUNDAMENTALS: SeedRow[] = [
  ['Estados de la oleada', 'Aprende a reconocer slow push, fast push, freeze y bounce. Antes de cada decisión pregúntate: ¿hacia dónde va mi oleada y qué quiero que haga?', 'Fundamentos', 1],
  ['Freeze cerca de tu torre', 'Si vas débil o el rival tiene prisa, mantén la oleada justo fuera del rango de tu torre dando solo el último golpe. Le obligas a sobreextenderse para farmear.', 'Fundamentos', 2],
  ['Slow push antes de recall', 'Acumula una oleada grande (mata solo los casters) y empuja justo antes de volver a base: pierdes menos minions y vuelves a tiempo.', 'Fundamentos', 2],
  ['Tradear por cooldowns', 'Ataca cuando el rival acaba de usar su habilidad principal y retrocede cuando la tiene lista. Cuenta los cooldowns importantes en voz alta si hace falta.', 'Fundamentos', 1],
  ['Meta de CS', 'Apunta a unos 7 CS por minuto. Revisa tu CS al minuto 10 en cada partida: es la métrica más fiable de tu laning.', 'Fundamentos', 1],
  ['Trackear al jungla rival', 'Fíjate dónde aparece el jungla al inicio y calcula su ruta. Si no lo sabes, juega como si estuviera en tu línea.', 'Fundamentos', 1],
  ['Recall con propósito', 'Vuelve a base cuando tengas oro para un componente clave y la oleada lo permita, no solo cuando tengas poca vida.', 'Fundamentos', 2],
  ['Mirar el minimapa', 'Mira el minimapa cada pocos segundos, sobre todo después de cada last hit. Es el hábito que más muertes evita.', 'Fundamentos', 1],
  ['Prioridad de línea', 'Si tu oleada empuja hacia el rival, tienes prioridad: puedes moverte al río o a un objetivo antes que él. Sin prioridad, no te muevas primero.', 'Fundamentos', 2],
  ['Revisar replays', 'Después de una derrota, mira tu primera muerte en el replay y escribe qué podías ver y no viste. Un error concreto vale más que diez partidas jugadas.', 'Fundamentos', 1],
]
