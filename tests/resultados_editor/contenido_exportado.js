/*
 * Archivo de contenido con estructura fija (DAT-002, DAT-003, DAT-004; SRS 3.9).
 * versión mayor.menor: cambiar textos, pistas, respuestas o dificultad sube la menor;
 * cambiar acertijos, piezas o niveles sube la mayor (las partidas guardadas dejan de ser compatibles).
 *
 * Tipo de contenido (CAM-008): "hecho" = hecho documentado, "adaptacion" = adaptación visual del equipo,
 * "ficcion" = ficción narrativa. Recursos (DAT-003): identificador, texto breve, imagen, fuente, permiso y tipo.
 *
 * Exportado con el editor de contenido (RF-009) el 2026-12-08. Versión 1.2.
 */
var CONTENIDO = {
  "version": "1.2",
  "titulo": "Reto Mixteca",
  "subtitulo": "La lámina perdida",
  "aviso": "La lámina y el aprendiz son una recreación ficticia creada para el juego; no son un documento histórico. Apoala, Tilantongo y Yanhuitlán son lugares reales. Textos en revisión (PEN-005).",
  "mision": "A una lámina de un códice le faltan tres fragmentos. Como aprendiz de lector de códices, recupera uno en cada lugar resolviendo su acertijo.",
  "niveles": [
    {
      "id": "n1",
      "nombre": "Nivel 1 · Apoala",
      "color": "#cfe1c2",
      "introduccion": "Muévete con las flechas o W A S D. Acércate a lo que brilla y pulsa E (o haz clic) para examinarlo. Reúne las 4 escenas y llévalas al códice.",
      "decoracion": [
        {
          "t": "rio",
          "puntos": [
            [
              0,
              470
            ],
            [
              180,
              430
            ],
            [
              380,
              490
            ],
            [
              620,
              440
            ],
            [
              960,
              480
            ]
          ],
          "ancho": 46
        },
        {
          "t": "arbol",
          "x": 150,
          "y": 170,
          "solido": true
        },
        {
          "t": "arbol",
          "x": 720,
          "y": 140,
          "solido": true
        },
        {
          "t": "roca",
          "x": 470,
          "y": 300,
          "w": 70,
          "h": 40,
          "solido": true
        },
        {
          "t": "cueva",
          "x": 830,
          "y": 330,
          "w": 90,
          "h": 70,
          "solido": true
        }
      ],
      "piezas": [
        {
          "id": "e1",
          "x": 210,
          "y": 210,
          "nombre": "Escena: el árbol",
          "texto": "Al principio había un gran árbol junto al río.",
          "tipo": "adaptacion"
        },
        {
          "id": "e2",
          "x": 640,
          "y": 210,
          "nombre": "Escena: la pareja",
          "texto": "Del árbol nació la primera pareja del linaje.",
          "tipo": "adaptacion"
        },
        {
          "id": "e3",
          "x": 330,
          "y": 400,
          "nombre": "Escena: la ofrenda",
          "texto": "La pareja hizo una ofrenda para agradecer su origen.",
          "tipo": "adaptacion"
        },
        {
          "id": "e4",
          "x": 800,
          "y": 260,
          "nombre": "Escena: la fundación",
          "texto": "Sus descendientes fundaron un señorío en la Mixteca.",
          "tipo": "adaptacion"
        }
      ],
      "estelas": [
        {
          "x": 90,
          "y": 330,
          "texto": "Los códices mixtecos se pintaban en tiras dobladas como biombo y no se leen de izquierda a derecha: se sigue la línea roja, que sube y baja en zigzag.",
          "tipo": "hecho"
        },
        {
          "x": 560,
          "y": 110,
          "texto": "La tradición mixteca sitúa en Apoala el origen de los linajes.",
          "tipo": "hecho"
        }
      ],
      "recursos": [],
      "altar": {
        "x": 480,
        "y": 150
      },
      "acertijo": {
        "enunciado": "Coloca las cuatro escenas en el orden en que se lee la lámina: sigue la línea roja.",
        "dificultad": "baja",
        "casillas": [
          {
            "x": 0,
            "y": 0,
            "etiqueta": ""
          },
          {
            "x": 0,
            "y": 1,
            "etiqueta": ""
          },
          {
            "x": 1,
            "y": 1,
            "etiqueta": ""
          },
          {
            "x": 1,
            "y": 0,
            "etiqueta": ""
          }
        ],
        "ruta": true,
        "respuesta": [
          "e1",
          "e3",
          "e2",
          "e4"
        ],
        "retro": "Aún no. Revisa el orden de la historia y sigue la línea roja.",
        "pistas": [
          "Pista nueva del editor: la ofrenda va antes de que nazca la pareja.",
          "La línea roja no va de izquierda a derecha: baja, avanza y vuelve a subir.",
          "La ofrenda la hace la pareja, así que no puede ir antes de que la pareja nazca."
        ]
      },
      "fragmento": "Fragmento 1: el árbol de origen"
    },
    {
      "id": "n2",
      "nombre": "Nivel 2 · Tilantongo",
      "color": "#e8d9b5",
      "introduccion": "En Tilantongo se recuerda la genealogía de sus señores. Reúne los tres glifos y lee las estelas para saber quién es quién.",
      "decoracion": [
        {
          "t": "roca",
          "x": 260,
          "y": 260,
          "w": 90,
          "h": 50,
          "solido": true
        },
        {
          "t": "roca",
          "x": 650,
          "y": 330,
          "w": 80,
          "h": 60,
          "solido": true
        },
        {
          "t": "arbol",
          "x": 820,
          "y": 150,
          "solido": true
        },
        {
          "t": "arbol",
          "x": 120,
          "y": 470,
          "solido": true
        }
      ],
      "piezas": [
        {
          "id": "g8venado",
          "x": 180,
          "y": 150,
          "nombre": "Glifo: 8 Venado",
          "texto": "Ocho puntos junto a una cabeza de venado.",
          "tipo": "adaptacion"
        },
        {
          "id": "g5lagarto",
          "x": 760,
          "y": 470,
          "nombre": "Glifo: 5 Lagarto",
          "texto": "Cinco puntos junto a una cabeza de lagarto.",
          "tipo": "adaptacion"
        },
        {
          "id": "g11agua",
          "x": 520,
          "y": 470,
          "nombre": "Glifo: 11 Agua",
          "texto": "Once puntos junto al signo del agua.",
          "tipo": "adaptacion"
        }
      ],
      "estelas": [
        {
          "x": 90,
          "y": 300,
          "texto": "Un nombre calendario se forma con un número, escrito con puntos, y el signo del día en que se nació.",
          "tipo": "hecho"
        },
        {
          "x": 400,
          "y": 120,
          "texto": "El señor de Tilantongo más recordado lleva el signo del venado.",
          "tipo": "hecho"
        },
        {
          "x": 870,
          "y": 320,
          "texto": "Su padre llevaba el signo del lagarto.",
          "tipo": "hecho"
        },
        {
          "x": 360,
          "y": 400,
          "texto": "Su madre llevaba el número once.",
          "tipo": "hecho"
        }
      ],
      "recursos": [],
      "altar": {
        "x": 600,
        "y": 150
      },
      "acertijo": {
        "enunciado": "Asigna a cada personaje de la genealogía su nombre calendario.",
        "dificultad": "media",
        "casillas": [
          {
            "x": 0,
            "y": 0,
            "etiqueta": "El señor de Tilantongo"
          },
          {
            "x": 1,
            "y": 0,
            "etiqueta": "Su padre"
          },
          {
            "x": 2,
            "y": 0,
            "etiqueta": "Su madre"
          }
        ],
        "ruta": false,
        "respuesta": [
          "g8venado",
          "g5lagarto",
          "g11agua"
        ],
        "retro": "Aún no. Compara cada glifo con lo que dicen las estelas.",
        "pistas": [
          "Lee las estelas del escenario: cada una describe a un personaje.",
          "Cuenta los puntos de cada glifo y fíjate en el signo que lo acompaña.",
          "La madre es la única pista que da un número; empieza por ella."
        ]
      },
      "fragmento": "Fragmento 2: la genealogía"
    },
    {
      "id": "n3",
      "nombre": "Nivel 3 · Yanhuitlán",
      "color": "#d9d3e3",
      "introduccion": "El ex convento de Yanhuitlán une lo prehispánico y lo colonial. Reúne las tres partes de la inscripción y descífrala.",
      "decoracion": [
        {
          "t": "templo",
          "x": 380,
          "y": 60,
          "w": 200,
          "h": 90,
          "solido": true
        },
        {
          "t": "roca",
          "x": 150,
          "y": 330,
          "w": 70,
          "h": 50,
          "solido": true
        },
        {
          "t": "roca",
          "x": 760,
          "y": 360,
          "w": 70,
          "h": 50,
          "solido": true
        }
      ],
      "piezas": [
        {
          "id": "i1",
          "x": 160,
          "y": 200,
          "nombre": "Inscripción: el señorío",
          "texto": "Un señorío mixteco gobernaba el valle.",
          "tipo": "hecho"
        },
        {
          "id": "i2",
          "x": 820,
          "y": 210,
          "nombre": "Inscripción: los frailes",
          "texto": "Llegaron frailes dominicos a la Mixteca.",
          "tipo": "hecho"
        },
        {
          "id": "i3",
          "x": 480,
          "y": 470,
          "nombre": "Inscripción: el templo",
          "texto": "Se levantaron el templo y el convento.",
          "tipo": "hecho"
        }
      ],
      "estelas": [
        {
          "x": 300,
          "y": 300,
          "texto": "Los frailes dominicos llegaron a la Mixteca en el siglo XVI.",
          "tipo": "hecho"
        },
        {
          "x": 640,
          "y": 270,
          "texto": "El templo se construyó después, en el mismo siglo, donde antes gobernaba un señorío.",
          "tipo": "hecho"
        },
        {
          "x": 860,
          "y": 470,
          "texto": "Esta inscripción también se lee siguiendo la línea roja, como los códices.",
          "tipo": "ficcion"
        }
      ],
      "recursos": [],
      "altar": {
        "x": 480,
        "y": 200
      },
      "acertijo": {
        "enunciado": "Descifra la inscripción: coloca las tres partes en orden siguiendo la línea roja.",
        "dificultad": "alta",
        "casillas": [
          {
            "x": 0,
            "y": 0,
            "etiqueta": ""
          },
          {
            "x": 1,
            "y": 1,
            "etiqueta": ""
          },
          {
            "x": 2,
            "y": 0,
            "etiqueta": ""
          }
        ],
        "ruta": true,
        "respuesta": [
          "i1",
          "i2",
          "i3"
        ],
        "retro": "Aún no. Ordena lo que ocurrió y sigue la línea roja.",
        "pistas": [
          "Lee las estelas: ¿qué existía antes de que llegaran los frailes?",
          "El templo no pudo construirse antes de que llegaran quienes lo edificaron.",
          "La línea roja baja al centro y vuelve a subir: ese es el orden de lectura."
        ]
      },
      "fragmento": "Fragmento 3: la inscripción del convento"
    }
  ]
};
if (typeof module !== "undefined" && module.exports) module.exports = CONTENIDO;
