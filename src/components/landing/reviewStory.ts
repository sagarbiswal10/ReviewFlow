export const questions = [
  ['How was your food?', 'Excellent', 'Good', 'Disappointing'],
  ['How was the ambience?', 'Beautiful', 'Pleasant', 'Too noisy'],
  ['How was the staff’s behaviour?', 'Very friendly', 'Helpful', 'Inattentive'],
  ['Would you recommend this café?', 'Yes, loved it!', 'Maybe', 'No'],
];
export const transcript =
  'I really enjoyed this place. The food was fresh, the ambience was beautiful, and the staff was very friendly. We had a great time here.';
export function draftReview(answers: number[] | null, alternate: boolean) {
  if (!answers)
    return alternate
      ? transcript
      : 'We had a lovely experience at this café. The food was fresh, the ambience was relaxing, and the staff was really welcoming. A great place to spend quality time and enjoy good food. Definitely worth visiting!';
  if (answers.length !== 4 || answers.some((i) => ![0, 1, 2].includes(i)))
    return '';
  if (!alternate && answers.every((i) => i === 0))
    return 'Had a wonderful time here! The food was delicious, the ambience was lovely, and the staff made us feel comfortable throughout. Perfect spot to spend time with someone special. Would definitely visit again!';
  const [food, room, service, recommend] = answers;
  const sentences = [
    [
      'The food was excellent.',
      'The food was good.',
      'I was disappointed with the food.',
    ][food],
    [
      'The café was beautiful.',
      'The atmosphere was pleasant.',
      'It was too noisy for me.',
    ][room],
    [
      'The staff were very friendly.',
      'I found the team helpful.',
      'The service could have been more attentive.',
    ][service],
    [
      'I loved it and would recommend a visit.',
      'I’m unsure whether I would recommend it.',
      'I wouldn’t recommend it.',
    ][recommend],
  ];
  return (
    alternate
      ? [sentences[1], sentences[2], sentences[0], sentences[3]]
      : sentences
  ).join(' ');
}
