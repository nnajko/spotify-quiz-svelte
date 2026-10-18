import type { LegalDocumentContent, LegalLocale } from './types';

const sv: LegalDocumentContent = {
	title: 'Användarvillkor',
	lastUpdatedLabel: 'Uppdaterade',
	effectiveNote:
		'Gäller direkt för nya användare. För dig som redan har ett konto gäller ändringarna 30 dagar efter att vi har meddelat dig via e-post, tidigast den 17 november 2026.',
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
				{ p: 'Quizlas är en webbtjänst för musikquiz och frågesport. Du kan bland annat:' },
				{
					ul: [
						'klistra in en länk till en publik Spotify-spellista och låta AI skriva frågor om låtarna (musikquiz)',
						'ange ett ämne och låta AI skapa en frågesport med fyra svarsalternativ per fråga',
						'starta ett partyspel direkt – med slumpade låtar ur vårt låtbibliotek eller från en spellista – där spelarna gissar låt eller artist bland fyra alternativ',
						'redigera, spara, dela och skicka in dina quiz för publicering',
						'spela quiz själv, vara värd på en skärm eller låta spelare svara i sina mobiler',
						'spela dagens utmaning och tävla på topplistor',
						'utforska, betygsätta och remixa andra användares publicerade quiz'
					]
				},
				{
					p: 'Du behöver inget Spotify-konto. Frågor och svarsalternativ i musikquiz och frågesporter skapas av AI och kan innehålla fel – kontrollera gärna quizet innan du använder det och rapportera fel med knappen ”Rapportera fel”. Smakprov på låtar kommer från tredje part och finns inte för alla låtar. Vi utvecklar tjänsten löpande och funktioner kan ändras.'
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
						'Att låta AI skapa ett musikquiz eller en frågesport kostar en kredit. Att spela quiz – själv eller som värd – och att starta ett partyspel är gratis. Krediter får du som välkomstbonus när du bekräftar ditt konto, i vissa kampanjer eller genom att köpa dem.',
						'Priser anges i svenska kronor inklusive eventuell moms. Betalning sker via Stripe. Ändrade priser påverkar inte krediter du redan köpt.',
						'Köpta krediter levereras till ditt konto direkt efter betalningen. Du får en orderbekräftelse via e-post.',
						'Krediter gäller i två år från det att du fick dem. Oanvända krediter förfaller därefter.',
						'Om en quizgenerering misslyckas av tekniska skäl får du tillbaka krediten automatiskt.',
						'Krediter kan inte överföras till någon annan eller växlas mot pengar, förutom i de fall som anges i dessa villkor eller i lag.',
						'Vi kan begränsa hur ofta quiz genereras (till exempel högst ett quiz per 30 minuter) och hur många låtar ett quiz kan ha. Användare som köpt krediter kan få skapa större quiz.',
						'Partyspel kräver ett konto. Vi kan begränsa hur många partyspel du startar (för närvarande högst tio per timme). Startar du ett partyspel från en spellista behöver den ha tillräckligt många låtar med smakprov (för närvarande minst åtta).'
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
						'Du ansvarar för att ditt innehåll inte bryter mot lag eller någon annans rättigheter.',
						'Partyspel är privata och kan inte publiceras.'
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
					p: 'Reglerna gäller även ämnen du anger för en frågesport. Ämnen kontrolleras automatiskt innan quizet skapas, och ett ämne som inte godkänns kostar ingen kredit.'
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
				},
				{
					p: 'I live-spel bestämmer värden över spelet och kan till exempel ta bort spelare och justera poäng. Svar som kommer in efter att tiden för en fråga har gått ut räknas inte. Värden kan se hur länge en spelare har lämnat spelsidan (till exempel bytt flik eller app) medan en fråga är öppen. Den informationen visas bara för värden och sparas inte efter spelet.'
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
	lastUpdatedLabel: 'Updated',
	effectiveNote:
		'These apply immediately to new users. If you already have an account, the changes apply 30 days after we have notified you by email, and no earlier than 17 November 2026.',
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
				{ p: 'Quizlas is a web service for music quizzes and trivia. Among other things you can:' },
				{
					ul: [
						'paste a link to a public Spotify playlist and let AI write questions about the songs (music quiz)',
						'enter a topic and let AI create a trivia quiz with four answer options per question',
						'start a party game right away – with random songs from our song library or from a playlist – where players guess the song or artist from four options',
						'edit, save and share your quizzes and submit them for publication',
						'play quizzes yourself, host them on one screen or let players answer on their phones',
						'play the daily challenge and compete on leaderboards',
						'explore, rate and remix other users’ published quizzes'
					]
				},
				{
					p: 'You do not need a Spotify account. Questions and answer options in music quizzes and trivia quizzes are created by AI and may contain mistakes – please check the quiz before you use it and report mistakes with the “Report a problem” button. Song previews come from third parties and are not available for every song. We develop the service continuously and features may change.'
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
						'Letting AI create a music quiz or a trivia quiz costs one credit. Playing quizzes – on your own or as a host – and starting a party game is free. You get credits as a welcome bonus when you confirm your account, in some promotions, or by buying them.',
						'Prices are in Swedish kronor including any VAT. Payment is handled by Stripe. Price changes do not affect credits you have already bought.',
						'Purchased credits are delivered to your account immediately after payment. You receive an order confirmation by email.',
						'Credits are valid for two years from when you received them. Unused credits expire after that.',
						'If a quiz generation fails for technical reasons, the credit is returned automatically.',
						'Credits cannot be transferred to anyone else or exchanged for money, except as set out in these terms or required by law.',
						'We may limit how often quizzes can be generated (for example at most one quiz per 30 minutes) and how many songs a quiz can have. Users who have bought credits may be able to create larger quizzes.',
						'Party games require an account. We may limit how many party games you start (currently at most ten per hour). If you start a party game from a playlist, it needs enough songs with previews (currently at least eight).'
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
						'You are responsible for making sure your content does not break the law or anyone else’s rights.',
						'Party games are private and cannot be published.'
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
					p: 'These rules also apply to topics you enter for a trivia quiz. Topics are checked automatically before the quiz is created, and a topic that is not accepted costs no credit.'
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
				},
				{
					p: 'In live games the host is in charge and can, for example, remove players and adjust scores. Answers that arrive after the time for a question has run out do not count. The host can see how long a player has left the game page (for example by switching tab or app) while a question is open. That information is shown only to the host and is not kept after the game.'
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
