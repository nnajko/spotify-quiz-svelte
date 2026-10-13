import type { LegalDocumentContent, LegalLocale } from './types';

const sv: LegalDocumentContent = {
	title: 'Användarvillkor',
	lastUpdatedLabel: 'Gäller från',
	tocTitle: 'Innehåll',
	intro:
		'Dessa villkor gäller när du använder Quizlas. Genom att skapa ett konto, köpa krediter eller använda tjänsten godkänner du villkoren. Villkoren begränsar aldrig de rättigheter du har som konsument enligt tvingande lag.',
	sections: [
		{
			id: 'about',
			title: '1. Vilka vi är',
			blocks: [
				{ p: 'Quizlas tillhandahålls av {seller}.' },
				{
					dl: [
						['Adress', '{address}'],
						['Organisationsnummer', '{orgNumber}'],
						['E-post', '{email}']
					]
				}
			]
		},
		{
			id: 'service',
			title: '2. Tjänsten',
			blocks: [
				{ p: 'Quizlas är en webbtjänst för musikquiz. Du kan bland annat:' },
				{
					ul: [
						'klistra in en länk till en publik Spotify-spellista och låta AI skapa ett quiz utifrån låtarna',
						'redigera, spara, dela och skicka in dina quiz för publicering',
						'spela quiz själv, vara värd på en skärm eller låta spelare svara i sina mobiler',
						'spela dagens utmaning och tävla på topplistor',
						'utforska, betygsätta och remixa andra användares publicerade quiz'
					]
				},
				{
					p: 'Du behöver inget Spotify-konto. Frågor skapas av AI och kan innehålla fel – kontrollera gärna quizet innan du använder det. Smakprov på låtar kommer från tredje part och finns inte för alla låtar. Vi utvecklar tjänsten löpande och funktioner kan ändras.'
				}
			]
		},
		{
			id: 'account',
			title: '3. Konto',
			blocks: [
				{
					ul: [
						'Du måste vara minst 13 år för att skapa ett konto. Är du under 18 år behöver du vårdnadshavares godkännande för att köpa krediter.',
						'Du ska lämna korrekta uppgifter och hålla ditt lösenord hemligt. Du ansvarar för det som görs med ditt konto.',
						'Du kan logga in med e-post och lösenord eller med Google.',
						'Kontakta oss direkt om du misstänker att någon annan använder ditt konto.'
					]
				}
			]
		},
		{
			id: 'credits',
			title: '4. Krediter, priser och betalning',
			blocks: [
				{
					ul: [
						'Att generera ett quiz kostar en kredit. Krediter får du som välkomstbonus när du bekräftar ditt konto, i vissa kampanjer eller genom att köpa dem.',
						'Priser anges i svenska kronor inklusive eventuell moms. Betalning sker via Stripe. Ändrade priser påverkar inte krediter du redan köpt.',
						'Köpta krediter levereras till ditt konto direkt efter betalningen. Du får en orderbekräftelse via e-post.',
						'Krediter gäller i två år från det att du fick dem. Oanvända krediter förfaller därefter.',
						'Om en quizgenerering misslyckas av tekniska skäl får du tillbaka krediten automatiskt.',
						'Krediter kan inte överföras till någon annan eller växlas mot pengar, förutom i de fall som anges i dessa villkor eller i lag.',
						'Vi kan begränsa hur ofta quiz genereras (till exempel högst ett quiz per 30 minuter) och hur många låtar ett quiz kan ha. Användare som köpt krediter kan få skapa större quiz.'
					]
				}
			]
		},
		{
			id: 'withdrawal',
			title: '5. Ångerrätt',
			blocks: [
				{
					p: 'Som konsument har du normalt 14 dagars ångerrätt vid köp på distans. Krediter är digitalt innehåll som levereras direkt. Innan du betalar ber vi dig därför samtycka till att leveransen påbörjas direkt och bekräfta att du förlorar ångerrätten när krediterna har levererats (2 kap. 11 § 11 lagen om distansavtal och avtal utanför affärslokaler). Utan det samtycket kan köpet inte genomföras. Samtycket bekräftas i orderbekräftelsen.'
				}
			]
		},
		{
			id: 'complaints',
			title: '6. Fel i tjänsten och reklamation',
			blocks: [
				{
					p: 'Fungerar tjänsten eller dina krediter inte som utlovat har du rättigheter enligt lagen (2022:260) om avtal om tillhandahållande av digitalt innehåll och digitala tjänster. Kontakta oss på {email} så snart du upptäcker felet. Vi rättar felet, återställer dina krediter eller betalar tillbaka det du betalat för det som inte fungerat.'
				}
			]
		},
		{
			id: 'content',
			title: '7. Ditt innehåll',
			blocks: [
				{
					ul: [
						'Du äger det innehåll du skapar. Du ger oss rätt att lagra, visa, anpassa och sprida det i den utsträckning som behövs för att driva och förbättra Quizlas.',
						'När ett quiz publiceras ger du dessutom andra användare rätt att spela, dela och remixa det inom Quizlas. Remixar visar att de bygger på ditt quiz.',
						'Ditt användarnamn, eller förnamn och första bokstaven i efternamnet, kan visas på topplistor och på publicerade quiz.',
						'Du ansvarar för att ditt innehåll inte bryter mot lag eller någon annans rättigheter.'
					]
				},
				{ p: 'Följande är inte tillåtet:' },
				{
					ul: [
						'hets, hat eller nedsättande innehåll om grupper eller personer, även i kodad form eller som dubbeltydigheter',
						'trakasserier, hot eller kränkningar av verkliga personer',
						'sexuellt innehåll, eller innehåll som förhärligar våld eller självskada',
						'spam, reklam eller vilseledande innehåll',
						'innehåll som gör intrång i någon annans immateriella rättigheter',
						'olämpliga smeknamn i multiplayer-spel'
					]
				},
				{
					p: 'Quiz som skickas in för publicering granskas automatiskt och vid behov manuellt (se [integritetspolicyn](/privacy#ai)). Vi kan avpublicera eller ta bort innehåll som bryter mot villkoren. Om vi gör det får du veta varför, och du kan be oss ompröva beslutet.'
				}
			]
		},
		{
			id: 'third-party',
			title: '8. Musik och innehåll från tredje part',
			blocks: [
				{
					p: 'Låtinformation hämtas från Spotify, smakprov från Apple (iTunes) och Deezer, och omslagsbilder från Unsplash enligt Unsplash licens. Rättigheterna tillhör respektive ägare. Quizlas är inte anslutet till, sponsrat av eller godkänt av Spotify, Apple, Deezer eller Unsplash. Varumärken tillhör sina respektive ägare.'
				},
				{ p: 'Quizlas design, kod och varumärke tillhör oss och får inte kopieras utan tillstånd.' }
			]
		},
		{
			id: 'acceptable-use',
			title: '9. Användning av tjänsten',
			blocks: [
				{ p: 'Du får inte:' },
				{
					ul: [
						'använda tjänsten i strid med lag',
						'försöka ta dig in i system eller konton du inte har behörighet till',
						'kringgå begränsningar, kreditsystemet eller säkerhetsåtgärder',
						'automatiskt hämta innehåll eller överbelasta tjänsten',
						'skapa flera konton för att få fler gratiskrediter'
					]
				}
			]
		},
		{
			id: 'liability',
			title: '10. Ansvar',
			blocks: [
				{
					p: 'Vi gör vårt bästa för att tjänsten ska fungera, men kan inte lova att den alltid är tillgänglig eller felfri, eller att AI-genererade frågor alltid är korrekta. Vi ansvarar inte för indirekta skador, som utebliven vinst, om vi inte har orsakat skadan med uppsåt eller genom grov vårdslöshet.'
				},
				{
					p: 'Begränsningarna gäller bara i den utsträckning lagen tillåter. De påverkar inte dina rättigheter som konsument enligt tvingande lag.'
				}
			]
		},
		{
			id: 'termination',
			title: '11. Avsluta konto',
			blocks: [
				{
					ul: [
						'Du kan när som helst radera ditt konto under Inställningar. Oanvända krediter försvinner då, så använd dem gärna först.',
						'Vi kan stänga av eller avsluta ett konto vid allvarliga eller upprepade brott mot villkoren. Om det är möjligt varnar vi först och förklarar varför.',
						'Om vi avslutar ditt konto utan att du brutit mot villkoren, eller lägger ned tjänsten, betalar vi tillbaka köpta krediter som inte har använts.'
					]
				}
			]
		},
		{
			id: 'changes',
			title: '12. Ändringar av villkoren',
			blocks: [
				{
					p: 'Vi kan ändra villkoren, till exempel när tjänsten eller lagen ändras. Väsentliga ändringar meddelar vi via e-post eller på webbplatsen minst 30 dagar innan de börjar gälla. Om du inte godkänner ändringarna kan du avsluta ditt konto innan de börjar gälla och få tillbaka pengarna för köpta krediter som inte har använts.'
				}
			]
		},
		{
			id: 'disputes',
			title: '13. Tillämplig lag och tvister',
			blocks: [
				{
					p: 'Svensk lag gäller. Som konsument behåller du det skydd du har enligt tvingande lag i det land där du bor.'
				},
				{
					p: 'Kontakta oss först på {email} så försöker vi lösa problemet. Om vi inte blir överens kan du vända dig till [Allmänna reklamationsnämnden (ARN)](https://www.arn.se), Box 174, 101 23 Stockholm. Tvister kan också prövas av allmän domstol i Sverige. Bor du i ett annat EU-land kan du även väcka talan där.'
				}
			]
		}
	]
};

const en: LegalDocumentContent = {
	title: 'Terms of Service',
	lastUpdatedLabel: 'Effective from',
	tocTitle: 'Contents',
	intro:
		'These terms apply when you use Quizlas. By creating an account, buying credits or using the service you accept the terms. They never limit the rights you have as a consumer under mandatory law.',
	sections: [
		{
			id: 'about',
			title: '1. Who we are',
			blocks: [
				{ p: 'Quizlas is provided by {seller}.' },
				{
					dl: [
						['Address', '{address}'],
						['Organisation number', '{orgNumber}'],
						['Email', '{email}']
					]
				}
			]
		},
		{
			id: 'service',
			title: '2. The service',
			blocks: [
				{ p: 'Quizlas is a web service for music quizzes. Among other things you can:' },
				{
					ul: [
						'paste a link to a public Spotify playlist and let AI create a quiz from its songs',
						'edit, save and share your quizzes and submit them for publication',
						'play quizzes yourself, host them on one screen or let players answer on their phones',
						'play the daily challenge and compete on leaderboards',
						'explore, rate and remix other users’ published quizzes'
					]
				},
				{
					p: 'You do not need a Spotify account. Questions are created by AI and may contain mistakes – please check the quiz before you use it. Song previews come from third parties and are not available for every song. We develop the service continuously and features may change.'
				}
			]
		},
		{
			id: 'account',
			title: '3. Your account',
			blocks: [
				{
					ul: [
						'You must be at least 13 years old to create an account. If you are under 18 you need a parent’s or guardian’s permission to buy credits.',
						'You must provide accurate information and keep your password secret. You are responsible for what is done with your account.',
						'You can sign in with email and password or with Google.',
						'Contact us immediately if you suspect someone else is using your account.'
					]
				}
			]
		},
		{
			id: 'credits',
			title: '4. Credits, prices and payment',
			blocks: [
				{
					ul: [
						'Generating a quiz costs one credit. You get credits as a welcome bonus when you confirm your account, in some promotions, or by buying them.',
						'Prices are in Swedish kronor including any VAT. Payment is handled by Stripe. Price changes do not affect credits you have already bought.',
						'Purchased credits are delivered to your account immediately after payment. You receive an order confirmation by email.',
						'Credits are valid for two years from when you received them. Unused credits expire after that.',
						'If a quiz generation fails for technical reasons, the credit is returned automatically.',
						'Credits cannot be transferred to anyone else or exchanged for money, except as set out in these terms or required by law.',
						'We may limit how often quizzes can be generated (for example at most one quiz per 30 minutes) and how many songs a quiz can have. Users who have bought credits may be able to create larger quizzes.'
					]
				}
			]
		},
		{
			id: 'withdrawal',
			title: '5. Right of withdrawal',
			blocks: [
				{
					p: 'As a consumer you normally have a 14-day right of withdrawal for distance purchases. Credits are digital content delivered immediately. Before you pay we therefore ask you to agree that delivery starts immediately and to acknowledge that you lose the right of withdrawal once the credits have been delivered (Chapter 2, Section 11(11) of the Swedish Distance and Off-Premises Contracts Act). The purchase cannot be completed without that consent. The consent is confirmed in the order confirmation.'
				}
			]
		},
		{
			id: 'complaints',
			title: '6. Faults and complaints',
			blocks: [
				{
					p: 'If the service or your credits do not work as promised, you have rights under the Swedish Act (2022:260) on contracts for the supply of digital content and digital services. Contact us at {email} as soon as you notice the fault. We will fix it, restore your credits or refund what you paid for what did not work.'
				}
			]
		},
		{
			id: 'content',
			title: '7. Your content',
			blocks: [
				{
					ul: [
						'You own the content you create. You give us the right to store, display, adapt and distribute it as needed to run and improve Quizlas.',
						'When a quiz is published, you also give other users the right to play, share and remix it within Quizlas. Remixes show that they are based on your quiz.',
						'Your username, or your first name and the first letter of your last name, may be shown on leaderboards and on published quizzes.',
						'You are responsible for making sure your content does not break the law or anyone else’s rights.'
					]
				},
				{ p: 'The following is not allowed:' },
				{
					ul: [
						'hate speech or demeaning content about groups or people, including in coded form or as double meanings',
						'harassment, threats or abuse of real people',
						'sexual content, or content glorifying violence or self-harm',
						'spam, advertising or misleading content',
						'content that infringes anyone else’s intellectual property',
						'inappropriate nicknames in multiplayer games'
					]
				},
				{
					p: 'Quizzes submitted for publication are reviewed automatically and, where needed, manually (see the [privacy policy](/privacy#ai)). We may unpublish or remove content that breaks these terms. If we do, we tell you why and you can ask us to reconsider.'
				}
			]
		},
		{
			id: 'third-party',
			title: '8. Music and third-party content',
			blocks: [
				{
					p: 'Song information comes from Spotify, previews from Apple (iTunes) and Deezer, and cover images from Unsplash under the Unsplash License. The rights belong to their respective owners. Quizlas is not affiliated with, sponsored or endorsed by Spotify, Apple, Deezer or Unsplash. Trademarks belong to their respective owners.'
				},
				{ p: 'Quizlas’s design, code and brand belong to us and may not be copied without permission.' }
			]
		},
		{
			id: 'acceptable-use',
			title: '9. Using the service',
			blocks: [
				{ p: 'You may not:' },
				{
					ul: [
						'use the service in breach of the law',
						'try to access systems or accounts you are not authorised to access',
						'circumvent limits, the credit system or security measures',
						'scrape content automatically or overload the service',
						'create multiple accounts to get more free credits'
					]
				}
			]
		},
		{
			id: 'liability',
			title: '10. Liability',
			blocks: [
				{
					p: 'We do our best to keep the service working, but we cannot promise that it is always available or error-free, or that AI-generated questions are always correct. We are not liable for indirect losses, such as lost profit, unless we caused the loss intentionally or through gross negligence.'
				},
				{
					p: 'These limitations apply only to the extent permitted by law. They do not affect your rights as a consumer under mandatory law.'
				}
			]
		},
		{
			id: 'termination',
			title: '11. Closing your account',
			blocks: [
				{
					ul: [
						'You can delete your account at any time under Settings. Unused credits are then lost, so you may want to use them first.',
						'We may suspend or close an account for serious or repeated breaches of these terms. Where possible we warn you first and explain why.',
						'If we close your account without you having breached the terms, or shut down the service, we refund purchased credits that have not been used.'
					]
				}
			]
		},
		{
			id: 'changes',
			title: '12. Changes to these terms',
			blocks: [
				{
					p: 'We may change these terms, for example when the service or the law changes. We announce significant changes by email or on the site at least 30 days before they take effect. If you do not accept the changes you can close your account before they take effect and get a refund for purchased credits that have not been used.'
				}
			]
		},
		{
			id: 'disputes',
			title: '13. Governing law and disputes',
			blocks: [
				{
					p: 'Swedish law applies. As a consumer you keep the protection you have under the mandatory law of the country where you live.'
				},
				{
					p: 'Please contact us first at {email} and we will try to solve the problem. If we cannot agree, you can turn to the [Swedish National Board for Consumer Disputes (ARN)](https://www.arn.se), Box 174, 101 23 Stockholm, Sweden. Disputes can also be tried by the general courts of Sweden. If you live in another EU country you may also bring proceedings there.'
				}
			]
		}
	]
};

export const termsContent: Record<LegalLocale, LegalDocumentContent> = { sv, en };
