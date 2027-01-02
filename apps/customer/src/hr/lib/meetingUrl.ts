// Meeting links are typed by hand, often without https://. Anything that isn't a web address becomes one, so it can't run as a script.
export const meetingUrl = (link: string) => /^https?:\/\//i.test(link) ? link : `https://${link}`;
