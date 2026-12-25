// First names the narrator has a recording of. Anyone else is announced by the
// browser's own Dutch voice when there is one, and always by name on screen.
export const NAMES = `
Aad Aafke Aagje Abdel Abdul Achmed Adam Adriaan Ahmed Aicha Alex Alexander Alice Ali Amber Amin Amina Amira Amy Andrea Andre Angela Anita Anja Anke Ank Anna Anne Annelies Annemarie Annemiek Annet Anniek Anouk Anton Antoinette Arend Arie Arjan Arjen Arno Arnold Arthur Astrid Ayoub
Babette Barbara Barend Bart Bas Bastiaan Beau Ben Benjamin Berend Bernard Bert Bianca Bilal Bob Bo Boaz Boris Bram Brenda Brigitte Britt
Cara Carin Carla Carlijn Carlo Carmen Carolien Caroline Casper Cas Cato Charlotte Chantal Charlie Chris Christa Christiaan Christian Christina Cindy Claire Claudia Clara Coen Cor Corine Cornelis Corrie Cynthia
Daan Damian Dana Daniel Danielle Danny David Dave Debbie Demi Denise Dennis Dewi Diana Dick Diederik Dieuwertje Dion Dirk Djoeke Dolf Dominique Donna Dorien Dylan
Ed Eddy Edwin Eefje Eelco Elena Elif Elin Eline Elisa Elise Ella Ellen Els Elsa Elly Emiel Emily Emma Emre Eric Erica Erik Erwin Esmee Esmeralda Esra Esther Eva Eveline Evelien Evi
Fabian Fatih Fatima Fay Feline Fem Femke Fenna Fien Fleur Floor Floris Frank Frans Fred Frederik Freek Frits
Gea Gerard Gerda Gerrit Gert Gijs Gerben Guus Guido Greetje Griet
Hamza Hanna Hannah Hanneke Hans Harm Harry Hassan Hein Helen Helena Hendrik Henk Henny Herman Hessel Hugo Huub
Ibrahim Ida Ilse Ilona Imane Imke Ina Ineke Inge Ingrid Irene Iris Isa Isabel Isabella Isabelle Ivo
Jaap Jack Jacob Jacqueline James Jan Janine Janna Janneke Jannes Jans Jarno Jasmijn Jason Jasper Jayden Jelle Jelmer Jennifer Jens Jeroen Jessica Jesse Jet Jeffrey Jim Jinnie Jip Jo Joan Job Jochem Joep Joeri Johan Johanna John Jolanda Jonas Jonathan Joost Jordy Jorik Joris Jos Josephine Joshua Joyce Judith Julia Julian Juliette Jurre Justin
Kaj Karel Karim Karin Kasper Kees Kelly Ken Kevin Khadija Kim Kimberly Kirsten Klaas Koen Koos Kristel Kyra
Lars Laura Lauren Laurens Leah Leen Lena Leo Leon Leonie Lex Lianne Lieke Lies Liesbeth Lina Linda Lisa Lisanne Liv Liz Lizzy Loes Lotte Lou Louis Louise Luc Luca Lucas Lucy Luna Luuk Lynn
Maaike Maarten Maartje Madelief Manon Marc Marcel Marco Margot Margriet Maria Marieke Marije Marijke Marijn Marina Marion Marit Marja Mark Marleen Marlies Marloes Martijn Martin Mats Matthijs Maud Maurice Max Maxime Mees Mehmet Melanie Melissa Merel Mia Michael Michel Michelle Michiel Mies Mike Mila Milan Mina Mira Mirjam Mirthe Mo Mohamed Mohammed Monique Morris Mustafa Myrthe
Nadia Nancy Naomi Natasja Neeltje Nick Nicky Nicole Niek Niels Nina Nienke Noa Noah Noor Noortje Nora Nour
Olaf Olga Olivia Olivier Omar Oscar Otto
Pascal Patricia Patrick Paul Paula Pauline Peter Petra Philip Pien Piet Pieter Pim Pleun Puck
Quinten Quinn
Rachel Rachid Ralph Ramon Raoul Rebecca Reinier Remco Remy Renate Rene Renee Renske Rianne Richard Rick Rico Rik Rob Robbert Robert Robin Roel Roland Romy Ron Ronald Roos Rosa Rosalie Rosanne Roxanne Ruben Rudolf Ruth Ruud Ryan
Saar Saartje Sabine Said Sam Samantha Samira Samuel Sander Sandra Sanne Sara Sarah Saskia Sebastiaan Selma Sem Senna Sharon Shirley Siem Simon Simone Sjaak Sjoerd Sofia Sofie Sophia Sophie Stan Stef Stefan Stefanie Stella Steven Stijn Sven Suze Suzanne Sylvia
Tamara Tara Teun Tess Thijs Thea Theo Thomas Thijmen Tijn Tijs Tim Timo Tineke Tinus Tobias Tom Toon Ton Tony Trijntje Truus Tygo
Valerie Vera Veerle Vincent Victor Vivian
Wendy Wesley Wessel Wiebe Wilco Willem Wilma Wim Wouter Wout
Xander Yara Yasmin Yasmina Youssef Yusuf Yvonne Yvette
Zeynep Zoe Zahra
Papa Mama Opa Oma
`.trim().split(/\s+/)

/** "Zoë 2" and "zoe" share one recording. */
export const nameSlug = (name) => name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]/g, '')

const known = new Set(NAMES.map(nameSlug))
export function nameClip(name) {
  const whole = nameSlug(name)
  if (known.has(whole)) return whole
  const first = nameSlug(name.trim().split(/[\s-]+/)[0])
  return known.has(first) ? first : null
}
