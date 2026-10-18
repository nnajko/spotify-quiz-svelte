import type { LegalDocumentContent, LegalLocale } from './types';

const sv: LegalDocumentContent = {
	title: 'Integritetspolicy',
	lastUpdatedLabel: 'Gäller från',
	tocTitle: 'Innehåll',
	intro:
		'Här beskriver vi vilka personuppgifter Quizlas behandlar, varför vi gör det, hur länge vi sparar dem och vilka rättigheter du har. Vi försöker samla in så lite som möjligt och säljer aldrig dina uppgifter.',
	sections: [
		{
			id: 'controller',
			title: '1. Personuppgiftsansvarig',
			blocks: [
				{ p: 'Personuppgiftsansvarig för behandlingen som beskrivs här är {seller}, som driver tjänsten Quizlas.' },
				{
					dl: [
						['Adress', '{address}'],
						['Organisationsnummer', '{orgNumber}'],
						['E-post', '{email}']
					]
				},
				{ p: 'Frågor om personuppgifter skickar du till {email} eller via [kontaktformuläret](/contact).' }
			]
		},
		{
			id: 'data',
			title: '2. Vilka uppgifter vi behandlar',
			blocks: [
				{
					dl: [
						[
							'Kontouppgifter',
							'Förnamn, efternamn, e-postadress, lösenord (lagras endast som en säker hash), valt språk, användarnamn om du väljer ett, när kontot skapades och bekräftades samt när du senast var aktiv. Loggar du in med Google sparar vi även ditt Google-konto-ID och de uppgifter Google delar (namn och e-post).'
						],
						[
							'Innehåll du skapar',
							'Quiz, frågor, svar, titlar och beskrivningar, ämnen du anger för frågesporter, betyg, favoriter och remixar. Partyspel du startar sparas i 30 dagar som privata quiz – med en referens till spellistan om du använde en – så att du kan köra dem igen. Publicerade quiz visas för alla. Väljer du ett användarnamn får du en publik profilsida som visar ditt namn och dina publicerade quiz.'
						],
						[
							'Spel och resultat',
							'Spelade omgångar, poäng och resultat i dagens utmaning. På topplistor visas ditt användarnamn, eller förnamn och första bokstaven i efternamnet. Spelar du dagens utmaning utan konto sparas resultatet med ett slumpmässigt ID från din webbläsare.'
						],
						[
							'Multiplayer',
							'Spelare som går med i ett spel via kod anger ett smeknamn och kan välja lag. Smeknamn, lag, svar, poäng och om spelaren är ansluten hålls bara i serverns minne under spelet. Medan en fråga är öppen registreras också när spelsidan döljs och blir synlig igen (till exempel byte av flik eller app eller låst skärm) och när anslutningen bryts. Den sammanlagda tiden (”tid borta”) visas bara för värden – aldrig för andra spelare – och sparas inte. Samma sak gäller när värden kopplar mobilen som fjärrkontroll. Allt raderas när spelet avslutas eller senast efter fyra timmars inaktivitet.'
						],
						[
							'Delade resultat',
							'Länkar för att dela ett resultat innehåller bara placering, antal spelare, poäng och quizets ID – inga namn.'
						],
						[
							'Köp',
							'Vilket paket du köpt, belopp, tidpunkt, Stripes referens för betalningen samt ditt samtycke till direkt leverans. Vi tar aldrig emot eller lagrar kortuppgifter – de hanteras av Stripe.'
						],
						[
							'Kontaktformuläret och Tyck till',
							'Din e-postadress, ditt meddelande och den IP-adress meddelandet skickades från. Skickar du en förfrågan om företagsevent sparar vi även de uppgifter du anger, till exempel namn, företag, telefonnummer, datum och antal deltagare. Skickar du synpunkter via Tyck till sparar vi ditt meddelande, ditt eventuella betyg, vilken sida du var på (utan resten av adressen), om du använde mobil eller dator och IP-adressen – och din e-postadress bara om du anger den eller är inloggad.'
						],
						[
							'Rapporter',
							'Om du rapporterar ett fel i ett quiz sparar vi anledningen, din eventuella kommentar och – om du är inloggad – ditt användar-ID. Vi sparar ingen IP-adress. Skaparen av quizet ser anledningen och kommentaren, men inte vem som skickade rapporten.'
						],
						[
							'Teknisk information',
							'IP-adress, tidpunkt, webbläsarinformation och vilka sidor och API-anrop som gjorts. Det används för säkerhet, felsökning och för att begränsa missbruk (till exempel för många inloggningsförsök).'
						],
						[
							'Analys (endast med samtycke)',
							'Om du godkänner analyscookies samlar Google Analytics in information om hur du använder webbplatsen, till exempel besökta sidor, ungefärlig plats och enhetstyp. Vi skickar då också händelser om vilka steg du tar (till exempel att du registrerar dig, skapar ett quiz eller startar ett spel) och, om du kom via en länk från till exempel ett avslutat quizspel, varifrån du registrerade dig. Uppgifterna är pseudonymiserade men räknas fortfarande som personuppgifter.'
						]
					]
				}
			]
		},
		{
			id: 'purposes',
			title: '3. Varför vi behandlar uppgifterna och med vilken rättslig grund',
			blocks: [
				{
					dl: [
						[
							'Tillhandahålla tjänsten',
							'Skapa och hantera ditt konto, generera och spara quiz, låta dig spela, dela och vara värd. Rättslig grund: avtal (art. 6.1 b GDPR).'
						],
						[
							'Köp och bokföring',
							'Genomföra köp, leverera krediter och skicka orderbekräftelse (avtal). Spara underlag enligt bokföringslagen (rättslig förpliktelse, art. 6.1 c).'
						],
						[
							'Tjänstemeddelanden',
							'E-post för att bekräfta din adress, återställa lösenord, bekräfta köp och informera om viktiga ändringar eller problem med ditt konto (avtal och berättigat intresse). Lämnar du sidan medan ett quiz skapas mejlar vi dig när det är klart – det kan du stänga av under Inställningar.'
						],
						[
							'Nyheter och erbjudanden',
							'Har du ett konto kan vi ibland mejla dig om nya funktioner, säsongsquiz och erbjudanden från Quizlas. Ett sådant mejl kan innehålla en gåva, till exempel en bonuskredit. Rättslig grund: berättigat intresse och vår kundrelation med dig (marknadsföringslagen). Varje mejl har en länk för att avsluta, och du kan när som helst stänga av nyheter under Inställningar. Mejl om ditt konto, som lösenordsåterställning, får du ändå.'
						],
						[
							'Säkerhet och missbruksskydd',
							'Loggning, begränsning av antal anrop och spärr efter upprepade misslyckade inloggningar (berättigat intresse, art. 6.1 f – att hålla tjänsten säker och tillgänglig).'
						],
						[
							'Granskning av publicerade quiz',
							'Quiz som skickas in för publicering granskas automatiskt och vid behov manuellt så att olämpligt innehåll inte publiceras (berättigat intresse). Se avsnitt 4.'
						],
						[
							'Rättvisa live-spel',
							'Visa värden hur länge en spelare har lämnat spelsidan medan en fråga är öppen, så att värden kan hålla spelet rättvist (berättigat intresse). Uppgiften visas bara för värden och sparas inte efter spelet.'
						],
						[
							'Svara på frågor',
							'Hantera meddelanden via kontaktformuläret och synpunkter via Tyck till (berättigat intresse).'
						],
						[
							'Rätta fel och olämpligt innehåll',
							'Ta emot och hantera rapporter om felaktiga eller olämpliga quiz så att innehållet blir korrekt och säkert (berättigat intresse).'
						],
						[
							'Förbättra tjänsten',
							'Användningsstatistik via Google Analytics, endast om du har samtyckt (samtycke, art. 6.1 a). Du kan när som helst återkalla samtycket.'
						]
					]
				}
			]
		},
		{
			id: 'ai',
			title: '4. AI och automatiserad granskning',
			blocks: [
				{
					p: 'Quizlas använder Google Gemini via ett betalt API för att skriva quizfrågor utifrån låtinformation i spellistan du skickar in, för att skriva frågesporter utifrån ämnet du anger och för att ta reda på när låtar ursprungligen släpptes. Google använder inte data från det betalda API:et för att träna sina modeller. Vi skickar ingen information om dig som person – bara låtinformation, ämnet och de inställningar du valt. Skriv därför inga personuppgifter i ämnet. Partyspel använder ingen AI.'
				},
				{
					p: 'När du skickar in ett quiz för publicering granskas texten automatiskt, dels mot en ordlista, dels av Gemini, för att upptäcka till exempel hat, trakasserier eller sexuellt innehåll. Granskningen kan leda till att quizet publiceras eller att du får tillbaka det med en förklaring så att du kan ändra det. Ett quiz avvisas aldrig slutgiltigt utan att en människa har granskat det, och du kan alltid kontakta oss för att få ett beslut omprövat.'
				}
			]
		},
		{
			id: 'recipients',
			title: '5. Vem vi delar uppgifter med',
			blocks: [
				{ p: 'Vi delar bara uppgifter med leverantörer som behövs för att driva tjänsten:' },
				{
					dl: [
						['Hetzner Online GmbH', 'Servrar, databas och loggar. Data lagras i Finland (EU).'],
						[
							'Brevo',
							'Skickar våra e-postmeddelanden, till exempel bekräftelse av e-postadress, lösenordsåterställning, orderbekräftelser och nyhetsmejl. Brevo behandlar din e-postadress, ditt namn och innehållet i meddelandet. Brevo är ett franskt företag och lagrar uppgifterna inom EU.'
						],
						[
							'Cloudflare',
							'All trafik till webbplatsen går via Cloudflare, som skyddar mot attacker och snabbar upp sidan. Cloudflare behandlar därför din IP-adress och tekniska uppgifter om anropen. Cloudflare sparar också tillfälligt kopior av publika sidor (till exempel startsidan och publicerade quiz) så att de laddar snabbare. Sidor med personliga uppgifter, som ditt konto, cachas inte.'
						],
						[
							'Stripe',
							'Betalningar. Stripe är självständigt personuppgiftsansvarig för betalningsuppgifterna, se [stripe.com/privacy](https://stripe.com/privacy).'
						],
						[
							'Google',
							'Gemini (AI-generering av musikquiz och frågesporter, kontroll av låtars utgivningsår och granskning av quizinnehåll), Google-inloggning om du väljer det, samt Google Analytics om du samtyckt.'
						],
						[
							'Spotify',
							'Vi hämtar låtinformation från publika spellistor på serversidan. Vi skickar inga uppgifter om dig till Spotify och loggar aldrig in på ditt Spotify-konto.'
						],
						[
							'Apple (iTunes) och Deezer',
							'30-sekunders smakprov spelas upp direkt från deras servrar. Din webbläsare kontaktar då dem, vilket innebär att de ser din IP-adress.'
						],
						[
							'Unsplash',
							'Omslagsbilder laddas från Unsplash servrar, vilket innebär att Unsplash ser din IP-adress.'
						]
					]
				},
				{
					p: 'Vi kan också behöva lämna ut uppgifter om lagen kräver det, till exempel till Skatteverket eller polisen. Vi säljer aldrig personuppgifter och delar dem inte med annonsörer.'
				}
			]
		},
		{
			id: 'transfers',
			title: '6. Överföring utanför EU/EES',
			blocks: [
				{
					p: 'Våra egna servrar finns i Finland. Cloudflare, Google och Stripe kan behandla uppgifter i USA. Alla tre är certifierade enligt EU–US Data Privacy Framework, och överföringarna skyddas dessutom av EU-kommissionens standardavtalsklausuler.'
				}
			]
		},
		{
			id: 'retention',
			title: '7. Hur länge vi sparar uppgifterna',
			blocks: [
				{
					dl: [
						['Konto', 'Så länge du har ditt konto. Konton som aldrig bekräftas raderas automatiskt efter 90 dagar.'],
						[
							'När du raderar ditt konto',
							'Kontouppgifter, krediter, inloggningar och dina partyspel raderas direkt. Quiz du har skapat finns kvar utan koppling till dig. Vill du att de också tas bort, radera dem innan du tar bort kontot eller kontakta oss.'
						],
						['Partyspel', 'Raderas automatiskt 30 dagar efter att de startades, och direkt om du raderar ditt konto.'],
						['Utskick', 'Vilka nyhetsmejl du har fått och när sparas så länge du har ditt konto, så att ingen får samma mejl eller bonuskredit två gånger. Raderas när du raderar ditt konto.'],
						['Köp', 'Sju år efter utgången av det kalenderår köpet gjordes, enligt bokföringslagen.'],
						['Kontaktmeddelanden och synpunkter', '12 månader. IP-adressen tas bort efter 30 dagar.'],
						['Rapporter', '12 månader efter att de hanterats. Ohanterade rapporter sparas tills de hanteras.'],
						['Live-spel och fjärrkontroll', 'Bara i serverns minne. Raderas när spelet avslutas eller senast efter fyra timmars inaktivitet.'],
						['Serverloggar', '30 dagar.'],
						['Länkar för bekräftelse och lösenord', 'Raderas 30 dagar efter att de använts eller gått ut.'],
						['Analys', 'Enligt inställningen i Google Analytics, högst 14 månader.']
					]
				}
			]
		},
		{
			id: 'cookies',
			title: '8. Cookies och lokal lagring',
			blocks: [
				{ p: 'Vi använder webbläsarens lokala lagring och, med ditt samtycke, cookies:' },
				{
					dl: [
						[
							'Nödvändigt (alltid)',
							'Inloggning (inloggningsnycklar sparas i webbläsarens lokala lagring och gäller i upp till sju dagar), språk, ljust/mörkt läge, ditt val om cookies, ditt anonyma ID för dagens utmaning, pågående spel (så att du kan återansluta till ett live-spel eller fortsätta ett quiz), om du har stängt en informationsbanner, visningsval (till exempel om ”tid borta” visas på värdskärmen), dina senaste inställningar som värd (läge, lag och extra skoj) och – tills du har bekräftat ditt konto – den e-postadress du registrerade dig med, så att vi kan fylla i den när du loggar in. Under registreringen sparas också tillfälligt (bara tills du stänger fliken) varifrån du kom, till exempel en länk från ett quizspel. Det skickas till Google Analytics bara om du har samtyckt.'
						],
						[
							'Analys (endast med samtycke)',
							'Google Analytics-cookies (_ga, _ga_*). De sätts först när du har godkänt dem.'
						]
					]
				},
				{
					p: 'Du kan ändra eller återkalla ditt samtycke när som helst via länken ”Cookieinställningar” längst ned på varje sida. Vi använder inga reklamcookies.'
				}
			]
		},
		{
			id: 'security',
			title: '9. Säkerhet',
			blocks: [
				{
					p: 'All trafik är krypterad (HTTPS). Lösenord lagras som säkra hashar, bekräftelse- och återställningslänkar lagras som hashar, tjänsten körs med begränsade rättigheter och åtkomsten till databasen är begränsad. Om det skulle inträffa en personuppgiftsincident som innebär en risk för dig meddelar vi dig och Integritetsskyddsmyndigheten (IMY) enligt GDPR.'
				}
			]
		},
		{
			id: 'rights',
			title: '10. Dina rättigheter',
			blocks: [
				{ p: 'Enligt GDPR har du rätt att:' },
				{
					ul: [
						'få veta vilka uppgifter vi har om dig och få en kopia (tillgång)',
						'få felaktiga uppgifter rättade (rättelse)',
						'få dina uppgifter raderade (radering) – du kan själv radera ditt konto under Inställningar',
						'begära att behandlingen begränsas (begränsning)',
						'få ut uppgifter du lämnat i ett maskinläsbart format (dataportabilitet)',
						'invända mot behandling som bygger på berättigat intresse (invändning)',
						'när som helst återkalla ett samtycke'
					]
				},
				{
					p: 'Kontakta oss på {email} för att använda dina rättigheter. Vi svarar inom en månad. Är du missnöjd med hur vi behandlar dina uppgifter kan du klaga hos [Integritetsskyddsmyndigheten (IMY)](https://www.imy.se).'
				}
			]
		},
		{
			id: 'children',
			title: '11. Barn',
			blocks: [
				{
					p: 'Du måste vara minst 13 år för att skapa ett konto. Vi samlar inte medvetet in uppgifter om yngre barn. Om du tror att ett barn under 13 har skapat ett konto, kontakta oss så raderar vi det.'
				}
			]
		},
		{
			id: 'changes',
			title: '12. Ändringar',
			blocks: [
				{
					p: 'Vi uppdaterar policyn när tjänsten eller lagarna ändras. Datumet högst upp visar när den senast ändrades. Vid större ändringar meddelar vi dig via e-post eller på webbplatsen innan de börjar gälla.'
				}
			]
		}
	]
};

const en: LegalDocumentContent = {
	title: 'Privacy Policy',
	lastUpdatedLabel: 'Effective from',
	tocTitle: 'Contents',
	intro:
		'This policy explains what personal data Quizlas processes, why, how long we keep it and what rights you have. We try to collect as little as possible and we never sell your data.',
	sections: [
		{
			id: 'controller',
			title: '1. Data controller',
			blocks: [
				{ p: 'The data controller for the processing described here is {seller}, who operates the Quizlas service.' },
				{
					dl: [
						['Address', '{address}'],
						['Organisation number', '{orgNumber}'],
						['Email', '{email}']
					]
				},
				{ p: 'Send questions about personal data to {email} or use the [contact form](/contact).' }
			]
		},
		{
			id: 'data',
			title: '2. What data we process',
			blocks: [
				{
					dl: [
						[
							'Account data',
							'First name, last name, email address, password (stored only as a secure hash), chosen language, username if you choose one, when the account was created and confirmed, and when you were last active. If you sign in with Google we also store your Google account ID and the data Google shares (name and email).'
						],
						[
							'Content you create',
							'Quizzes, questions, answers, titles and descriptions, topics you enter for trivia quizzes, ratings, favourites and remixes. Party games you start are saved for 30 days as private quizzes – with a reference to the playlist if you used one – so you can run them again. Published quizzes are visible to everyone. If you choose a username you get a public profile page showing your name and your published quizzes.'
						],
						[
							'Games and results',
							'Games played, scores and daily challenge results. Leaderboards show your username, or your first name and the first letter of your last name. If you play the daily challenge without an account, your result is stored with a random ID from your browser.'
						],
						[
							'Multiplayer',
							'Players who join a game with a code enter a nickname and may pick a team. Nicknames, teams, answers, scores and whether a player is connected are kept only in the server’s memory during the game. While a question is open we also register when the game page is hidden and visible again (for example switching tab or app, or locking the screen) and when the connection drops. The total (“time away”) is shown only to the host – never to other players – and is not stored. The same applies when the host connects a phone as a remote control. Everything is deleted when the game ends or after at most four hours of inactivity.'
						],
						[
							'Shared results',
							'Links for sharing a result contain only the place, number of players, score and the quiz ID – no names.'
						],
						[
							'Purchases',
							'The package you bought, amount, time, Stripe’s payment reference and your consent to immediate delivery. We never receive or store card details – Stripe handles them.'
						],
						[
							'Contact form and feedback',
							'Your email address, your message and the IP address it was sent from. If you send a request about a company event, we also store the details you enter, such as name, company, phone number, date and number of participants. If you send feedback, we store your message, your rating if you give one, which page you were on (without the rest of the address), whether you used a phone or a computer and the IP address – and your email address only if you enter it or are logged in.'
						],
						[
							'Reports',
							'If you report a problem with a quiz, we store the reason, your comment if you add one and – if you are logged in – your user ID. We do not store your IP address. The quiz creator sees the reason and comment, but not who sent the report.'
						],
						[
							'Technical data',
							'IP address, time, browser information and which pages and API calls were made. Used for security, troubleshooting and to limit abuse (for example too many login attempts).'
						],
						[
							'Analytics (only with consent)',
							'If you accept analytics cookies, Google Analytics collects information about how you use the site, such as pages visited, approximate location and device type. We then also send events about the steps you take (for example signing up, creating a quiz or starting a game) and, if you arrived through a link from for example a finished quiz game, where you signed up from. The data is pseudonymised but still counts as personal data.'
						]
					]
				}
			]
		},
		{
			id: 'purposes',
			title: '3. Why we process the data and on what legal basis',
			blocks: [
				{
					dl: [
						[
							'Providing the service',
							'Creating and managing your account, generating and saving quizzes, letting you play, share and host. Legal basis: contract (Art. 6(1)(b) GDPR).'
						],
						[
							'Purchases and bookkeeping',
							'Completing purchases, delivering credits and sending an order confirmation (contract). Keeping records under the Swedish Bookkeeping Act (legal obligation, Art. 6(1)(c)).'
						],
						[
							'Service emails',
							'Emails to confirm your address, reset your password, confirm purchases and tell you about important changes or problems with your account (contract and legitimate interest). If you leave the page while a quiz is being created, we email you when it is ready – you can turn this off under Settings.'
						],
						[
							'News and offers',
							'If you have an account, we may occasionally email you about new features, seasonal quizzes and offers from Quizlas. Such an email may include a gift, for example a bonus credit. Legal basis: legitimate interest and our customer relationship with you (Swedish Marketing Act). Every email has an unsubscribe link, and you can turn news off at any time under Settings. You will still get emails about your account, such as password resets.'
						],
						[
							'Security and abuse prevention',
							'Logging, rate limiting and blocking after repeated failed logins (legitimate interest, Art. 6(1)(f) – keeping the service secure and available).'
						],
						[
							'Reviewing published quizzes',
							'Quizzes submitted for publication are reviewed automatically and, where needed, manually so that inappropriate content is not published (legitimate interest). See section 4.'
						],
						[
							'Fair live games',
							'Showing the host how long a player has left the game page while a question is open, so the host can keep the game fair (legitimate interest). It is shown only to the host and not kept after the game.'
						],
						['Answering questions', 'Handling messages sent through the contact form and feedback (legitimate interest).'],
						[
							'Fixing errors and inappropriate content',
							'Receiving and handling reports about incorrect or inappropriate quizzes so that content stays correct and safe (legitimate interest).'
						],
						[
							'Improving the service',
							'Usage statistics through Google Analytics, only if you have consented (consent, Art. 6(1)(a)). You can withdraw consent at any time.'
						]
					]
				}
			]
		},
		{
			id: 'ai',
			title: '4. AI and automated review',
			blocks: [
				{
					p: 'Quizlas uses Google Gemini through a paid API to write quiz questions from the song information in the playlist you submit, to write trivia quizzes from the topic you enter and to find out when songs were originally released. Google does not use data from the paid API to train its models. We send no information about you as a person – only song information, the topic and the settings you chose. So please do not put personal data in the topic. Party games use no AI.'
				},
				{
					p: 'When you submit a quiz for publication, its text is reviewed automatically, against a word list and by Gemini, to detect for example hate, harassment or sexual content. The review may publish the quiz or return it to you with an explanation so you can change it. A quiz is never finally rejected without a human review, and you can always contact us to have a decision reconsidered.'
				}
			]
		},
		{
			id: 'recipients',
			title: '5. Who we share data with',
			blocks: [
				{ p: 'We only share data with providers needed to run the service:' },
				{
					dl: [
						['Hetzner Online GmbH', 'Servers, database and logs. Data is stored in Finland (EU).'],
						[
							'Brevo',
							'Sends our emails, for example email confirmation, password resets, order confirmations and news emails. Brevo processes your email address, your name and the content of the message. Brevo is a French company and stores the data within the EU.'
						],
						[
							'Cloudflare',
							'All traffic to the site passes through Cloudflare, which protects against attacks and speeds up the site. Cloudflare therefore processes your IP address and technical data about the requests. Cloudflare also temporarily stores copies of public pages (for example the home page and published quizzes) so they load faster. Pages with personal data, such as your account, are not cached.'
						],
						[
							'Stripe',
							'Payments. Stripe is an independent controller for payment data, see [stripe.com/privacy](https://stripe.com/privacy).'
						],
						[
							'Google',
							'Gemini (AI generation of music quizzes and trivia quizzes, checking songs’ release years and reviewing quiz content), Google sign-in if you choose it, and Google Analytics if you have consented.'
						],
						[
							'Spotify',
							'We fetch song information from public playlists on the server. We send no data about you to Spotify and never sign in to your Spotify account.'
						],
						[
							'Apple (iTunes) and Deezer',
							'30-second previews are played directly from their servers. Your browser contacts them, which means they see your IP address.'
						],
						['Unsplash', 'Cover images are loaded from Unsplash’s servers, which means Unsplash sees your IP address.']
					]
				},
				{
					p: 'We may also have to disclose data where the law requires it, for example to the Swedish Tax Agency or the police. We never sell personal data and do not share it with advertisers.'
				}
			]
		},
		{
			id: 'transfers',
			title: '6. Transfers outside the EU/EEA',
			blocks: [
				{
					p: 'Our own servers are in Finland. Cloudflare, Google and Stripe may process data in the United States. All three are certified under the EU–US Data Privacy Framework, and the transfers are also covered by the European Commission’s standard contractual clauses.'
				}
			]
		},
		{
			id: 'retention',
			title: '7. How long we keep data',
			blocks: [
				{
					dl: [
						['Account', 'As long as you have your account. Accounts that are never confirmed are deleted automatically after 90 days.'],
						[
							'When you delete your account',
							'Account data, credits, sessions and your party games are deleted immediately. Quizzes you created remain without any link to you. If you want them removed too, delete them before deleting your account or contact us.'
						],
						['Party games', 'Deleted automatically 30 days after they were started, and immediately if you delete your account.'],
						['Mailings', 'Which news emails you have received, and when, is kept as long as you have your account, so nobody gets the same email or bonus credit twice. Deleted when you delete your account.'],
						['Purchases', 'Seven years after the end of the calendar year of the purchase, as required by the Swedish Bookkeeping Act.'],
						['Contact messages and feedback', '12 months. The IP address is removed after 30 days.'],
						['Reports', '12 months after they were handled. Unhandled reports are kept until they are handled.'],
						['Live games and remote control', 'Only in the server’s memory. Deleted when the game ends or after at most four hours of inactivity.'],
						['Server logs', '30 days.'],
						['Confirmation and password links', 'Deleted 30 days after they were used or expired.'],
						['Analytics', 'According to the Google Analytics setting, at most 14 months.']
					]
				}
			]
		},
		{
			id: 'cookies',
			title: '8. Cookies and local storage',
			blocks: [
				{ p: 'We use your browser’s local storage and, with your consent, cookies:' },
				{
					dl: [
						[
							'Necessary (always)',
							'Sign-in (sign-in keys are stored in your browser’s local storage and last up to seven days), language, light/dark mode, your cookie choice, your anonymous daily challenge ID, games in progress (so you can rejoin a live game or continue a quiz), whether you closed an information banner, display choices (for example whether “time away” is shown on the host screen), your latest host settings (mode, teams and extra fun) and – until you have confirmed your account – the email address you registered with, so we can fill it in when you log in. During sign-up we also temporarily store (only until you close the tab) where you came from, for example a link from a quiz game. It is sent to Google Analytics only if you have consented.'
						],
						['Analytics (only with consent)', 'Google Analytics cookies (_ga, _ga_*). They are set only after you accept them.']
					]
				},
				{
					p: 'You can change or withdraw your consent at any time through the “Cookie settings” link at the bottom of every page. We do not use advertising cookies.'
				}
			]
		},
		{
			id: 'security',
			title: '9. Security',
			blocks: [
				{
					p: 'All traffic is encrypted (HTTPS). Passwords are stored as secure hashes, confirmation and reset links are stored as hashes, the service runs with limited privileges and database access is restricted. If a personal data breach that poses a risk to you occurs, we will notify you and the Swedish Authority for Privacy Protection (IMY) as required by GDPR.'
				}
			]
		},
		{
			id: 'rights',
			title: '10. Your rights',
			blocks: [
				{ p: 'Under GDPR you have the right to:' },
				{
					ul: [
						'know what data we hold about you and get a copy (access)',
						'have incorrect data corrected (rectification)',
						'have your data deleted (erasure) – you can delete your account yourself under Settings',
						'ask us to restrict processing (restriction)',
						'receive data you provided in a machine-readable format (portability)',
						'object to processing based on legitimate interest (objection)',
						'withdraw consent at any time'
					]
				},
				{
					p: 'Contact us at {email} to exercise your rights. We reply within one month. If you are unhappy with how we process your data you can complain to the [Swedish Authority for Privacy Protection (IMY)](https://www.imy.se) or the authority in your country.'
				}
			]
		},
		{
			id: 'children',
			title: '11. Children',
			blocks: [
				{
					p: 'You must be at least 13 years old to create an account. We do not knowingly collect data about younger children. If you believe a child under 13 has created an account, contact us and we will delete it.'
				}
			]
		},
		{
			id: 'changes',
			title: '12. Changes',
			blocks: [
				{
					p: 'We update this policy when the service or the law changes. The date at the top shows when it last changed. For significant changes we notify you by email or on the site before they take effect.'
				}
			]
		}
	]
};

export const privacyContent: Record<LegalLocale, LegalDocumentContent> = { sv, en };
