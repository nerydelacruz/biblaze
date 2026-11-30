type Entry = { verse: number; questions: [string, string, string, string, string, string] };

const entries: Entry[] = [
  { verse: 1, questions: ['¿Quién salió de la casa?', 'Jesús', '¿Dónde se sentó Jesús?', 'Junto al mar', '¿De dónde salió Jesús aquel día?', 'De la casa'] },
  { verse: 2, questions: ['¿Dónde estaba toda la gente?', 'En la playa', '¿En qué entró Jesús antes de sentarse?', 'En la barca', '¿Qué se juntó alrededor de Jesús?', 'Mucha gente'] },
  { verse: 3, questions: ['¿Quién salió a sembrar?', 'El sembrador', '¿Cómo habló Jesús muchas cosas?', 'Por parábolas', '¿Qué salió a hacer el sembrador?', 'Sembrar'] },
  { verse: 4, questions: ['¿Qué comió la semilla junto al camino?', 'Las aves', '¿Dónde cayó parte de la semilla comida por las aves?', 'Junto al camino', '¿Qué hicieron las aves con la semilla?', 'La comieron'] },
  { verse: 5, questions: ['¿Dónde cayó otra parte de la semilla?', 'En pedregales', '¿Por qué brotó pronto la semilla en pedregales?', 'Porque no tenía profundidad de tierra', '¿Cómo era la cantidad de tierra en los pedregales?', 'No había mucha tierra'] },
  { verse: 6, questions: ['¿Qué pasó con la planta al salir el sol?', 'Se quemó', '¿Por qué se secó?', 'Porque no tenía raíz', '¿Qué salió antes de que se quemara?', 'El sol'] },
  { verse: 7, questions: ['¿Qué ahogó la semilla?', 'Los espinos', '¿Dónde cayó parte de la semilla ahogada?', 'Entre espinos', '¿Qué hicieron los espinos antes de ahogarla?', 'Crecieron'] },
  { verse: 8, questions: ['¿Dónde cayó la semilla que dio fruto?', 'En buena tierra', '¿Qué produjo la semilla en buena tierra?', 'Fruto', '¿Qué rendimientos se mencionan?', 'A ciento, a sesenta y a treinta por uno'] },
  { verse: 9, questions: ['¿Quién debe oír?', 'El que tiene oídos para oír', '¿Qué debe hacer el que tiene oídos para oír?', 'Oír', '¿Con qué expresión termina esta parte de la parábola?', 'El que tiene oídos para oír, oiga'] },
  { verse: 10, questions: ['¿Quiénes se acercaron a Jesús?', 'Los discípulos', '¿Qué preguntaron los discípulos?', 'Por qué les hablaba por parábolas', '¿Sobre qué forma de hablar preguntaron?', 'Sobre las parábolas'] },
  { verse: 11, questions: ['¿Qué les es dado saber a los discípulos?', 'Los misterios del reino de los cielos', '¿A quiénes no les es dado saber esos misterios?', 'A ellos', '¿De qué reino son los misterios mencionados?', 'Del reino de los cielos'] },
  { verse: 12, questions: ['¿Qué recibirá cualquiera que tiene?', 'Se le dará y tendrá más', '¿Qué pasará al que no tiene?', 'Aun lo que tiene le será quitado', '¿Quién tendrá más según Jesús?', 'Cualquiera que tiene'] },
  { verse: 13, questions: ['¿Cómo les habla Jesús?', 'Por parábolas', '¿Qué ocurre aunque vean?', 'No ven', '¿Qué ocurre aunque oigan?', 'No oyen ni entienden'] },
  { verse: 14, questions: ['¿De quién es la profecía que se cumple?', 'De Isaías', '¿Qué sucede al oír según la profecía?', 'Oiréis y no entenderéis', '¿Qué sucede al ver según la profecía?', 'Veréis y no percibiréis'] },
  { verse: 15, questions: ['¿Qué se ha engrosado?', 'El corazón de este pueblo', '¿Cómo oyen con los oídos?', 'Pesadamente', '¿Qué han cerrado?', 'Sus ojos'] },
  { verse: 16, questions: ['¿Por qué son bienaventurados sus ojos?', 'Porque ven', '¿Por qué son bienaventurados sus oídos?', 'Porque oyen', '¿Qué dos partes llama bienaventuradas Jesús?', 'Los ojos y los oídos'] },
  { verse: 17, questions: ['¿Quiénes desearon ver y oír?', 'Muchos profetas y justos', '¿Qué pasó con lo que desearon ver?', 'No lo vieron', '¿Qué pasó con lo que desearon oír?', 'No lo oyeron'] },
  { verse: 18, questions: ['¿Qué parábola invita Jesús a oír?', 'La parábola del sembrador', '¿Qué manda Jesús hacer con la parábola?', 'Oírla', '¿De quién trata la parábola que introduce Jesús?', 'Del sembrador'] },
  { verse: 19, questions: ['¿Quién arrebata lo sembrado en el corazón?', 'El malo', '¿Qué oye quien fue sembrado junto al camino?', 'La palabra del reino', '¿Qué le ocurre a quien oye la palabra del reino y no la entiende?', 'El malo arrebata lo sembrado en su corazón'] },
  { verse: 20, questions: ['¿Cómo recibe la palabra el sembrado en pedregales?', 'Con gozo', '¿Cuándo recibe la palabra?', 'Al momento', '¿Qué hace antes de recibir la palabra?', 'La oye'] },
  { verse: 21, questions: ['¿Qué le falta al sembrado en pedregales?', 'Raíz en sí', '¿Qué ocurre al venir la aflicción o la persecución por causa de la palabra?', 'Luego tropieza', '¿Cómo es su duración?', 'De corta duración'] },
  { verse: 22, questions: ['¿Qué ahoga la palabra entre espinos?', 'El afán de este siglo y el engaño de las riquezas', '¿En qué se convierte la palabra ahogada?', 'En infructuosa', '¿Qué hace primero el sembrado entre espinos?', 'Oye la palabra'] },
  { verse: 23, questions: ['¿Qué hace con la palabra el sembrado en buena tierra?', 'La oye y la entiende', '¿Qué da el sembrado en buena tierra?', 'Fruto', '¿Cuánto produce?', 'A ciento, a sesenta y a treinta por uno'] },
  { verse: 24, questions: ['¿Qué sembró el hombre en su campo?', 'Buena semilla', '¿A qué se asemeja el reino de los cielos en esta parábola?', 'A un hombre que sembró buena semilla en su campo', '¿Dónde sembró el hombre?', 'En su campo'] },
  { verse: 25, questions: ['¿Quién sembró cizaña?', 'El enemigo', '¿Entre qué sembró la cizaña?', 'Entre el trigo', '¿Cuándo vino el enemigo?', 'Mientras dormían los hombres'] },
  { verse: 26, questions: ['¿Qué apareció cuando la hierba salió y dio fruto?', 'La cizaña', '¿Qué hizo la hierba antes de aparecer la cizaña?', 'Salió y dio fruto', '¿Cuándo apareció la cizaña?', 'Cuando salió la hierba y dio fruto'] },
  { verse: 27, questions: ['¿Quiénes preguntaron por la cizaña?', 'Los siervos del padre de familia', '¿Qué preguntaron los siervos sobre la semilla?', 'Si había sembrado buena semilla en su campo', '¿Qué preguntaron acerca de la cizaña?', 'De dónde la tenía el campo'] },
  { verse: 28, questions: ['¿Quién había hecho esto?', 'Un enemigo', '¿Qué propusieron hacer los siervos?', 'Ir y arrancar la cizaña', '¿Qué preguntaron los siervos después de la respuesta?', 'Si quería que fueran y arrancaran la cizaña'] },
  { verse: 29, questions: ['¿Permitió el padre de familia arrancar la cizaña?', 'No', '¿Qué podía arrancarse junto con la cizaña?', 'El trigo', '¿Por qué no debían arrancar la cizaña?', 'Para no arrancar también el trigo'] },
  { verse: 30, questions: ['¿Hasta cuándo debían crecer juntos?', 'Hasta la siega', '¿Qué debían hacer primero los segadores?', 'Recoger la cizaña y atarla en manojos para quemarla', '¿Dónde debían recoger el trigo?', 'En el granero'] },
  { verse: 31, questions: ['¿A qué se asemeja el reino de los cielos?', 'Al grano de mostaza', '¿Quién tomó y sembró el grano?', 'Un hombre', '¿Dónde fue sembrado el grano?', 'En su campo'] },
  { verse: 32, questions: ['¿Qué hacen las aves en las ramas?', 'Hacen nidos', '¿Cómo es el grano de mostaza entre las semillas?', 'La más pequeña de todas las semillas', '¿Qué llega a ser al crecer?', 'La mayor de las hortalizas y se hace árbol'] },
  { verse: 33, questions: ['¿Qué tomó la mujer?', 'Levadura', '¿En cuántas medidas de harina escondió la levadura?', 'En tres medidas', '¿Hasta cuándo estuvo escondida?', 'Hasta que todo fue leudado'] },
  { verse: 34, questions: ['¿Cómo habló Jesús a la gente?', 'Por parábolas', '¿Hablaba a la gente sin parábolas?', 'No', '¿A quién habló Jesús todo esto?', 'A la gente'] },
  { verse: 35, questions: ['¿Qué abrirá el profeta en parábolas?', 'Su boca', '¿Qué declarará?', 'Cosas escondidas desde la fundación del mundo', '¿Por qué habló Jesús así?', 'Para que se cumpliese lo dicho por el profeta'] },
  { verse: 36, questions: ['¿Dónde entró Jesús después de despedir a la gente?', 'En la casa', '¿Qué pidieron los discípulos?', 'Que les explicara la parábola de la cizaña del campo', '¿Qué hizo Jesús con la gente antes de entrar?', 'La despidió'] },
  { verse: 37, questions: ['¿Quién siembra la buena semilla?', 'El Hijo del Hombre', '¿Qué siembra el Hijo del Hombre?', 'La buena semilla', '¿A quién identifica Jesús como sembrador?', 'Al Hijo del Hombre'] },
  { verse: 38, questions: ['¿Qué representa el campo?', 'El mundo', '¿Quiénes son la buena semilla?', 'Los hijos del reino', '¿Quiénes son la cizaña?', 'Los hijos del malo'] },
  { verse: 39, questions: ['¿Quién es el enemigo que sembró la cizaña?', 'El diablo', '¿Qué es la siega?', 'El fin del siglo', '¿Quiénes son los segadores?', 'Los ángeles'] },
  { verse: 40, questions: ['¿Qué se hace con la cizaña?', 'Se arranca y se quema en el fuego', '¿Cuándo será así?', 'En el fin de este siglo', '¿En qué se quema la cizaña?', 'En el fuego'] },
  { verse: 41, questions: ['¿A quiénes enviará el Hijo del Hombre?', 'A sus ángeles', '¿De dónde recogerán a los que sirven de tropiezo?', 'De su reino', '¿A quiénes recogerán además de los que sirven de tropiezo?', 'A los que hacen iniquidad'] },
  { verse: 42, questions: ['¿Dónde los echarán?', 'En el horno de fuego', '¿Qué habrá allí?', 'El lloro y el crujir de dientes', '¿Qué tipo de horno se menciona?', 'Un horno de fuego'] },
  { verse: 43, questions: ['¿Cómo resplandecerán los justos?', 'Como el sol', '¿Dónde resplandecerán los justos?', 'En el reino de su Padre', '¿Qué invitación cierra el versículo?', 'El que tiene oídos para oír, oiga'] },
];

const sections = [
  { title: 'Jesús enseña junto al mar', range: [1, 3] },
  { title: 'Parábola del sembrador', range: [3, 9] },
  { title: 'Por qué habla en parábolas', range: [10, 13] },
  { title: 'La profecía de Isaías', range: [14, 17] },
  { title: 'Explicación del sembrador', range: [18, 23] },
  { title: 'El trigo y la cizaña', range: [24, 30] },
  { title: 'Mostaza y levadura', range: [31, 35] },
  { title: 'Explicación de la cizaña', range: [36, 39] },
  { title: 'El fin del siglo', range: [40, 43] },
];
const levels = ['Fácil', 'Intermedio', 'Difícil'];
const colors = ['yellow', 'pink', 'purple'];

export const mateoTopics = levels.flatMap((level, levelIndex) => sections.map((section, sectionIndex) => ({
  id: `M${sectionIndex + 1}-${levelIndex + 1}`,
  title: `Mateo 13: ${section.title}`,
  subtitle: `Versículos ${section.range[0]}-${section.range[1]} · ${level}`,
  color: colors[levelIndex],
  label: level,
  questions: entries.filter(entry => entry.verse >= section.range[0] && entry.verse <= section.range[1]).map(entry => {
    if (sectionIndex === 0 && entry.verse === 3) {
      const questions = [
        { question: '¿Cómo habló Jesús muchas cosas?', options: ['Por parábolas', 'Por cartas', 'Por señales'], answer: 0 },
        { question: 'Completa: «Y les habló muchas cosas por ___».', options: ['parábolas', 'caminos', 'semillas'], answer: 0 },
        { question: '¿Qué frase coincide con el inicio del versículo?', options: ['Y les habló muchas cosas por parábolas, diciendo:', 'Y les habló pocas cosas por parábolas, diciendo:', 'Y les habló muchas cosas por parábolas, oyendo:'], answer: 0 },
      ];
      return { ...questions[levelIndex], reference: 'Mateo 13:3' };
    }
    const correct = entry.questions[levelIndex * 2 + 1];
    const distractors = entries
      .filter(other => other.verse !== entry.verse)
      .map(other => other.questions[levelIndex * 2 + 1])
      .filter((answer, index, answers) => answer !== correct && answers.indexOf(answer) === index)
      .slice((entry.verse * 3) % 25, (entry.verse * 3) % 25 + 3);
    const answer = (entry.verse + levelIndex) % 4;
    const options = [...distractors];
    options.splice(answer, 0, correct);
    return { question: entry.questions[levelIndex * 2], options, answer, reference: `Mateo 13:${entry.verse}` };
  }),
})));

mateoTopics.push({
  id: 'M10', title: 'Mateo 13: repaso y desafío', subtitle: 'Listas y detalles · Mateo 13:1-43', color: 'yellow', label: 'Repaso',
  questions: [
    { question: '¿Qué rendimientos produjo la buena tierra?', options: ['A ciento, a sesenta y a treinta por uno', 'A diez, a veinte y a cuarenta por uno', 'A ciento y a cincuenta por uno', 'A treinta y a sesenta por uno'], answer: 0, reference: 'Mateo 13:8, 23' },
    { question: '¿Qué ahoga la palabra entre espinos?', options: ['Las aves y el sol', 'El afán de este siglo y el engaño de las riquezas', 'La siega y el fuego', 'La harina y la levadura'], answer: 1, reference: 'Mateo 13:22' },
    { question: '¿Qué representan el campo, la siega y los segadores?', options: ['El reino, el trigo y los siervos', 'La casa, el sol y las aves', 'El mundo, el fin del siglo y los ángeles', 'La playa, el mar y los discípulos'], answer: 2, reference: 'Mateo 13:38-39' },
    { question: '¿Qué harán primero los segadores con la cizaña?', options: ['Recogerla en el granero', 'Sembrarla en el campo', 'Dejarla entre el trigo para siempre', 'Recogerla y atarla en manojos para quemarla'], answer: 3, reference: 'Mateo 13:30' },
    { question: '¿Qué desearon muchos profetas y justos?', options: ['Ver lo que veían y oír lo que oían los discípulos', 'Sembrar mostaza y recoger trigo', 'Entrar en una barca y sentarse en la playa', 'Arrancar la cizaña antes de la siega'], answer: 0, reference: 'Mateo 13:17' },
    { question: '¿Qué hizo la mujer con la levadura?', options: ['La puso en el granero', 'La escondió en tres medidas de harina hasta que todo fue leudado', 'La sembró entre el trigo', 'La ató en manojos'], answer: 1, reference: 'Mateo 13:33' },
  ],
});