/* Secciones de cada capítulo: se usan en Memoria y en Competir. */
export const blocks: Record<string,{ from:number; to:number; title:string }[]> = {
  Mateo: [
    { from:1, to:9, title:'La parábola del sembrador' },
    { from:10, to:17, title:'¿Por qué les hablas por parábolas?' },
    { from:18, to:23, title:'Explicación del sembrador' },
    { from:24, to:30, title:'La parábola de la cizaña' },
    { from:31, to:32, title:'El grano de mostaza' },
    { from:33, to:33, title:'La levadura' },
    { from:34, to:35, title:'Se cumple la profecía: habla en parábolas' },
    { from:36, to:43, title:'Explicación de la cizaña' },
  ],
  Lucas: [
    { from:25, to:29, title:'La pregunta del intérprete de la ley' },
    { from:30, to:35, title:'La parábola del buen samaritano' },
    { from:36, to:37, title:'¿Quién fue el prójimo? Ve, y haz tú lo mismo' },
  ],
};
