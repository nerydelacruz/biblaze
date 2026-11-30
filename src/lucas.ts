type Question = { question: string; options: string[]; answer: number; reference: string };

function question(level: string, text: string, correct: string, alternatives: string[], verse: string, answer: number): Question {
  const options = [...alternatives];
  options.splice(answer, 0, correct);
  return { question: `${level}: ${text}`, options, answer, reference: `Lucas 10:${verse}` };
}

export const lucasTopics = [
  {
    id: 'L1', title: 'La pregunta sobre la vida eterna', subtitle: 'Lucas 10:25–28', color: 'yellow', label: 'Lucas · L1',
    questions: [
      question('Fácil', '¿Quién se levantó para hablar con Jesús?', 'Un intérprete de la ley', ['Un sacerdote', 'Un levita', 'Un mesonero'], '25', 0),
      question('Intermedio', '¿Qué quería heredar el intérprete?', 'La vida eterna', ['Dos denarios', 'Una cabalgadura', 'Un mesón'], '25', 1),
      question('Difícil', '¿Con qué intención hizo su pregunta el intérprete?', 'Para probarle', ['Para cuidar al herido', 'Para pagar al mesonero', 'Para vendar heridas'], '25', 2),
      question('Fácil', '¿Sobre qué preguntó Jesús al intérprete?', 'Sobre lo escrito en la ley', ['Sobre el precio del mesón', 'Sobre la cabalgadura', 'Sobre los ladrones'], '26', 3),
      question('Intermedio', 'Además de preguntar qué estaba escrito en la ley, ¿qué preguntó Jesús?', '¿Cómo lees?', ['¿Quién es mi prójimo?', '¿Cuándo regresarás?', '¿Dónde está Jericó?'], '26', 0),
      question('Difícil', '¿Qué par de preguntas aparece en la respuesta de Jesús?', '¿Qué está escrito en la ley? ¿Cómo lees?', ['¿Quién es mi prójimo? ¿Cómo lees?', '¿Qué está escrito en la ley? ¿Cuándo regresas?', '¿Quién fue el prójimo? ¿Qué gastaste?'], '26', 1),
      question('Fácil', 'Según la respuesta del intérprete, ¿a quién se debe amar como a uno mismo?', 'Al prójimo', ['Al mesonero solamente', 'Al sacerdote solamente', 'Al levita solamente'], '27', 2),
      question('Intermedio', '¿A quién se debe amar con todo el corazón, alma, fuerzas y mente?', 'Al Señor tu Dios', ['Al intérprete de la ley', 'Al hombre herido', 'Al mesonero'], '27', 3),
      question('Difícil', '¿Cuál es la lista completa de lo que se menciona para amar al Señor?', 'Corazón, alma, fuerzas y mente', ['Corazón, aceite, fuerzas y mente', 'Alma, fuerzas, vino y mente', 'Corazón, alma y cabalgadura'], '27', 0),
      question('Fácil', '¿Cómo calificó Jesús la respuesta del intérprete?', 'Bien has respondido', ['No has respondido', 'Has llegado tarde', 'Pasaste de largo'], '28', 1),
      question('Intermedio', '¿Qué dijo Jesús que sucedería si hacía esto?', 'Vivirás', ['Recibirás dos denarios', 'Viajarás a Jericó', 'Llegarás al mesón'], '28', 2),
      question('Difícil', '¿Qué instrucción y promesa siguieron a «Bien has respondido»?', 'Haz esto, y vivirás', ['Ve al mesón, y pagarás', 'Pasa de largo, y regresarás', 'Lee la ley, y partirás'], '28', 3),
    ],
  },
  {
    id: 'L2', title: 'El hombre en el camino', subtitle: 'Lucas 10:29–32', color: 'pink', label: 'Lucas · L2',
    questions: [
      question('Fácil', '¿Qué preguntó el intérprete a Jesús?', '¿Y quién es mi prójimo?', ['¿Cómo lees?', '¿Cuánto gastaste?', '¿Dónde está el mesón?'], '29', 0),
      question('Intermedio', '¿A quién quería justificar el intérprete?', 'A sí mismo', ['Al sacerdote', 'Al mesonero', 'A los ladrones'], '29', 1),
      question('Difícil', '¿Qué hizo el intérprete queriendo justificarse a sí mismo?', 'Preguntó a Jesús quién era su prójimo', ['Dio dos denarios al mesonero', 'Vendó las heridas del hombre', 'Descendió de Jerusalén a Jericó'], '29', 2),
      question('Fácil', '¿En manos de quiénes cayó el hombre?', 'De ladrones', ['De sacerdotes', 'De levitas', 'De mesoneros'], '30', 3),
      question('Intermedio', '¿De dónde a dónde descendía el hombre?', 'De Jerusalén a Jericó', ['De Jericó a Jerusalén', 'Del mesón a Jerusalén', 'De Jericó al mesón'], '30', 0),
      question('Difícil', '¿Cómo dejaron los ladrones al hombre después de despojarle y herirle?', 'Medio muerto', ['Cuidando el mesón', 'Sobre su cabalgadura', 'Con dos denarios'], '30', 1),
      question('Fácil', '¿Quién descendió por aquel camino?', 'Un sacerdote', ['Un mesonero', 'Un intérprete de la ley', 'Un ladrón'], '31', 2),
      question('Intermedio', '¿Qué hizo el sacerdote al ver al hombre?', 'Pasó de largo', ['Vendó sus heridas', 'Le dio dos denarios', 'Lo llevó al mesón'], '31', 3),
      question('Difícil', '¿Qué describe el texto sobre el sacerdote?', 'Descendió por aquel camino, lo vio y pasó de largo', ['Llegó al mesón y pagó dos denarios', 'Vio al hombre y vendó sus heridas', 'Cayó en manos de ladrones'], '31', 0),
      question('Fácil', '¿Quién también pasó de largo?', 'Un levita', ['El mesonero', 'El samaritano', 'Jesús'], '32', 1),
      question('Intermedio', '¿Qué hizo el levita al ver al hombre?', 'Pasó de largo', ['Lo llevó al mesón', 'Le echó aceite y vino', 'Prometió regresar'], '32', 2),
      question('Difícil', '¿Hasta dónde llegó el levita antes de ver al hombre?', 'Cerca de aquel lugar', ['Hasta el mesón', 'Hasta Jerusalén', 'Hasta Jericó'], '32', 3),
    ],
  },
  {
    id: 'L3', title: 'La misericordia del samaritano', subtitle: 'Lucas 10:33–35', color: 'purple', label: 'Lucas · L3',
    questions: [
      question('Fácil', '¿Quién fue movido a misericordia al ver al hombre?', 'Un samaritano', ['Un sacerdote', 'Un levita', 'Un ladrón'], '33', 0),
      question('Intermedio', '¿Qué hacía el samaritano cuando vino cerca del hombre?', 'Iba de camino', ['Partía del mesón otro día', 'Interpretaba la ley', 'Descendía de una cabalgadura'], '33', 1),
      question('Difícil', '¿Qué secuencia describe al samaritano en este versículo?', 'Vino cerca, lo vio y fue movido a misericordia', ['Lo vio, pasó de largo y regresó', 'Sacó dinero, partió y vendó heridas', 'Preguntó, respondió y pasó de largo'], '33', 2),
      question('Fácil', '¿Qué hizo el samaritano con las heridas?', 'Las vendó', ['Las ignoró', 'Las mostró al sacerdote', 'Las dejó sin atender'], '34', 3),
      question('Intermedio', '¿Qué echó el samaritano en las heridas?', 'Aceite y vino', ['Agua y vino', 'Aceite y agua', 'Dos denarios'], '34', 0),
      question('Difícil', '¿Cómo trasladó al hombre y qué hizo después?', 'Lo puso en su cabalgadura, lo llevó al mesón y cuidó de él', ['Lo dejó en el camino y pasó de largo', 'Lo llevó a Jerusalén y lo dejó con el sacerdote', 'Le dio dos denarios y lo envió a Jericó'], '34', 1),
      question('Fácil', '¿Cuántos denarios dio al mesonero?', 'Dos', ['Uno', 'Tres', 'Diez'], '35', 2),
      question('Intermedio', '¿Cuándo prometió pagar lo gastado de más?', 'Cuando regresara', ['Antes de partir', 'Al llegar el sacerdote', 'Cuando llegara el levita'], '35', 3),
      question('Difícil', '¿Qué pidió al mesonero y qué prometió?', 'Que cuidara del hombre y que pagaría lo gastado de más al regresar', ['Que pasara de largo y que guardara la cabalgadura', 'Que despojara al hombre y regresara a Jericó', 'Que vendiera aceite y vino por dos denarios'], '35', 0),
    ],
  },
  {
    id: 'L4', title: 'Ve y haz tú lo mismo', subtitle: 'Lucas 10:36–37', color: 'pink', label: 'Lucas · L4',
    questions: [
      question('Fácil', '¿Sobre quién preguntó Jesús quién había sido su prójimo?', 'El que cayó en manos de los ladrones', ['El sacerdote', 'El mesonero', 'El intérprete de la ley'], '36', 1),
      question('Intermedio', '¿Entre cuántos preguntó Jesús quién había sido el prójimo?', 'Tres', ['Dos', 'Cuatro', 'Cinco'], '36', 2),
      question('Difícil', '¿Qué preguntó Jesús acerca de los tres?', 'Quién fue el prójimo del que cayó en manos de los ladrones', ['Quién había escrito la ley', 'Quién había pagado al sacerdote', 'Quién descendía de Jericó a Jerusalén'], '36', 3),
      question('Fácil', '¿Quién fue identificado como prójimo?', 'El que usó de misericordia con él', ['El que pasó de largo primero', 'El que pasó de largo después', 'El que lo despojó'], '37', 0),
      question('Intermedio', '¿Qué instrucción dio Jesús al final?', 'Ve, y haz tú lo mismo', ['Pasa de largo', 'Regresa al mesón', 'Da dos denarios al sacerdote'], '37', 1),
      question('Difícil', '¿Qué respuesta precedió a la instrucción final de Jesús?', 'El que usó de misericordia con él', ['El que escribió la ley', 'El que descendió por el camino', 'El que recibió dos denarios'], '37', 2),
    ],
  },
  {
    id: 'L-repaso', title: 'Repaso y desafío de Lucas', subtitle: 'Listas y detalles de Lucas 10:25–37', color: 'yellow', label: 'Lucas · Repaso',
    questions: [
      question('Desafío', '¿En qué orden aparecen quienes vieron al hombre en el camino?', 'Sacerdote, levita y samaritano', ['Levita, sacerdote y samaritano', 'Samaritano, sacerdote y levita', 'Sacerdote, samaritano y levita'], '31–33', 3),
      question('Desafío', '¿Qué dos cosas hicieron los ladrones antes de dejar al hombre medio muerto?', 'Lo despojaron y lo hirieron', ['Lo vendaron y lo cuidaron', 'Le dieron dinero y lo llevaron al mesón', 'Lo vieron y pasaron de largo'], '30', 0),
      question('Desafío', '¿Qué dos líquidos usó el samaritano al vendar las heridas?', 'Aceite y vino', ['Agua y aceite', 'Vino y agua', 'Ninguno de los dos'], '34', 1),
      question('Repaso', '¿Qué dos mandamientos mencionó el intérprete?', 'Amar al Señor con todo y al prójimo como a uno mismo', ['Amar al sacerdote y pagar al mesonero', 'Amar a los ladrones y pasar de largo', 'Amar al levita y viajar a Jericó'], '27', 2),
      question('Desafío', '¿Qué hizo el samaritano otro día al partir?', 'Dio dos denarios al mesonero y prometió pagar lo gastado de más', ['Quitó dos denarios al hombre herido', 'Pasó de largo ante el hombre', 'Preguntó quién era su prójimo'], '35', 3),
    ],
  },
];