import type { MailingDraft } from '$lib/api/mailings';

/**
 * Default "Quizlas 2.0 + uppdaterade villkor" mailing: news, a thank-you bonus credit and the
 * 30-day notice of the updated terms ({villkorsdatum} is filled in as the send date + 30 days).
 */
export const QUIZLAS_2_TEMPLATE: MailingDraft = {
	name: 'Quizlas 2.0 + uppdaterade villkor',
	subject: 'Quizlas har fått en rejäl uppgradering (och nya villkor)',
	preheader: 'Party-läge, frågesport, TV-läge – och en kredit på oss.',
	audience: 'AllVerified',
	grantBonusCredit: true,
	body: `# Hej {förnamn}!

Vi har byggt om stora delar av Quizlas, och vi vill berätta vad som är nytt – och att vi har uppdaterat våra användarvillkor.

## 🎁 Tack för att du är med – här är en kredit på oss

Vi har lagt in **1 gratis kredit** på ditt konto. Använd den till ett eget musikquiz av din spellista eller en frågesport om vad du vill.

[[Skapa ditt quiz]]({skapaUrl})

## Det här är nytt

- 🎉 **Party-läge** – starta direkt med slumpade låtar från vårt bibliotek, välj årtionde och gissa bland fyra svar i mobilen. Gratis.
- 🧠 **Frågesport** – skriv ett ämne, så skriver AI:n kluriga frågor om vad som helst.
- 📺 **Visa på TV** – öppna quizlas.se/tv på TV:n och styr allt från mobilen.
- 🏆 **Ställning efter varje fråga**, prispall och dubbla poäng i finalen.
- 🎄 **Säsongsquiz** – julquiz, nyårsquiz, Mello och fler.

[[Spela nu]]({spelaUrl})

---

## Uppdaterade villkor

Vi har uppdaterat våra användarvillkor och vår integritetspolicy så att de beskriver de nya funktionerna, till exempel partyläget och frågesport. De nya villkoren gäller från **{villkorsdatum}**. Du hittar dem på [quizlas.se/terms](/terms) och [quizlas.se/privacy](/privacy). Om du fortsätter använda Quizlas efter det datumet godkänner du de nya villkoren. Vill du inte det kan du radera ditt konto under [Inställningar](/settings).

Tack för att du spelar!
Niklas, Quizlas`
};

export const EMPTY_MAILING: MailingDraft = {
	name: '',
	subject: '',
	preheader: '',
	audience: 'AllVerified',
	grantBonusCredit: false,
	body: '# Hej {förnamn}!\n\n'
};
