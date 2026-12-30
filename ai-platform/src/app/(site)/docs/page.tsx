import type { Metadata } from "next";
import Link from "next/link";
import { Closing, PageBody, PageHead } from "@/components/Page";

export const metadata: Metadata = { title: "Documentation", description: "How to use ModelCorp: accounts, chats, files, customers, invoices, websites, connections, approvals, routines and credits.", alternates: { canonical: "/docs" } };

export default function DocsPage() {
  return (
    <>
      <PageHead title="How ModelCorp works." intro="Everything you need to set it up and run it yourself." />
      <PageBody prose>
        <h2>Start</h2>
        <ol>
          <li><b>Create an account.</b> Enter your email and open the link we send. There&rsquo;s no password.</li>
          <li><b>Say who it&rsquo;s for.</b> Yourself, a new idea, a business or a team. Then describe your goals in a sentence or two.</li>
          <li><b>Connect an app.</b> Optional. You can do it later.</li>
          <li><b>Create a project and ask for something.</b> A clear result works best: &ldquo;a 90-day marketing plan for my bakery&rdquo; beats &ldquo;help with marketing&rdquo;.</li>
        </ol>
        <h2 id="chat">Chats and projects</h2>
        <p>A project keeps a goal together with its chats, documents and memory. ModelCorp remembers lasting facts, such as what you sell or when you deliver. You can read them and delete any of them in Settings.</p>
        <h2 id="checkup">Check-up</h2>
        <p>Ask for a business assessment and ModelCorp looks at your records, your connected apps and the web, then saves a report. What it finds goes on your Check-up page, most important first, with the evidence, how sure it is, and a button that starts the next step. The same page watches your own records for late invoices, quiet quotes and waiting leads without using credits. Once you start on something that can be counted, it shows the number then and now.</p>
        <h2 id="files">Files</h2>
        <p>Press Attach, or drop files on the chat box. ModelCorp reads PDFs, photos, Word, Excel, CSV and text files, up to 10 MB each. They&rsquo;re kept in Documents, so you can use them again.</p>
        <h2 id="business">Customers, tasks and money</h2>
        <p>Say what happened: &ldquo;Ana wants two shelves, call her on Friday.&rdquo; ModelCorp adds the customer and the task. To bring in a list you already have, attach the spreadsheet and ask. You can also do all of it by hand in Today, Customers and Money.</p>
        <p>Quotes and invoices start as drafts. Finishing one fixes its numbers and gives it a private link for your customer, who can print it, or accept a quote. Put your address and how to pay you in Settings once, and they&rsquo;re printed on each. When money arrives, mark the invoice paid and it&rsquo;s added up for you.</p>
        <h2 id="products">Products and Amazon FBA</h2>
        <p>Choose the Amazon or online shop setup, or tell a chat about something you sell, and Products appears in the sidebar. Fill in the price, cost, shipping, fees and ads for one item to see what a sale leaves you. Add your stock, the last 30 days of sales and how long an order takes, and it works out when to reorder, with 14 days to spare. Products that need ordering or lose money also show on Today or your Check-up page.</p>
        <p>Amazon Seller Central can&rsquo;t be connected yet. Download a report there, attach it to a chat, and ask ModelCorp to update your products. It matches them by your own code (SKU).</p>
        <h2 id="cards">Card payments</h2>
        <p>In Settings, choose your country and set up card payments. Stripe asks who you are and where to pay out, in an account that&rsquo;s yours. From then on, the link of every invoice has a Pay button, and a paid invoice is marked and recorded by itself. To give money back, refund it in Stripe.</p>
        <h2 id="bookings">Online booking</h2>
        <p>In Bookings, add what people can book, set your hours and switch the page on. Visitors only see times that are free, and each time can be taken once. They get a link to cancel, and you see everything in Bookings and on Today. It doesn&rsquo;t read your other calendars yet, so mark those times as kept free.</p>
        <h2 id="assistant">Website assistant</h2>
        <p>Open Assistant, write what it should know about your business and what to find out from a lead, then try it on the same page. While you test, no lead or booking is saved. On Pro and Business you can switch it on, name your website and paste one line of code into it. Websites you made with ModelCorp get a link by themselves, and you can share its link anywhere.</p>
        <p>Each lead becomes a customer with a task to reply, and you get an email. If online booking is open, it can book a free time too. It uses your credits, up to the monthly limit you choose. When it can&rsquo;t answer, visitors can still leave their details. If the button doesn&rsquo;t show, your website may block outside scripts: use the link instead.</p>
        <h2 id="repeat">Repeat invoices and follow-ups</h2>
        <p>Open an invoice and choose Repeat this invoice, or ask in a chat. Each new one waits for you as a draft. On Pro and Business it can also be finished and emailed by itself. In Settings, under Automatic follow-ups, the owner can switch on reminders for late invoices (1, 7 and 14 days after the due date), review requests two days after payment, and text reminders for bookings where they&rsquo;re available. Everything that goes out is in your Activity.</p>
        <h2 id="presentations">Presentations and small apps</h2>
        <p>Ask for a presentation and it opens as slides with speaker notes. Press Present for full screen, or print it to a PDF. Ask for a small app, such as a price calculator or a checklist, and it runs on its own page in Documents. What you save in it is shared with your workspace. If you put it online, each visitor&rsquo;s entries stay in their own browser. Apps are sealed off: they can&rsquo;t reach your account, your other records or the internet.</p>
        <h2 id="websites">Websites</h2>
        <p>Ask for a website, then approve putting it online or do it from its page in Documents. If it has a contact form, each message adds a customer and a task to reply. Changes stay private until you update the live site, and you can take it offline whenever you like. Live sites don&rsquo;t run scripts, so an online shop needs another service. On Pro and Business a site can use your own domain: open it in Documents and follow the steps.</p>
        <h2 id="connections">Connections</h2>
        <p>Open Connections, choose an app and sign in at the app itself. For each one, pick what it allows:</p>
        <ul>
          <li><b>Read only.</b> ModelCorp can look things up. It can&rsquo;t change anything.</li>
          <li><b>Ask before every change.</b> It can also prepare changes, and each one waits for your approval.</li>
        </ul>
        <p>You can add a service that isn&rsquo;t listed if it supports MCP, an open standard for connecting AI. Paste its address, and an access token if it needs one. Services you add this way ask before every action, even reading. <Link href="/platform/connect">See the apps</Link>.</p>
        <h2 id="approvals">Approvals</h2>
        <p>When an action needs approval, the chat shows exactly what will happen. Approve it and it runs, once. Decline it, or simply write something else, and it doesn&rsquo;t.</p>
        <h2 id="routines">Routines</h2>
        <p>Ask for something &ldquo;every Monday&rdquo; or &ldquo;every month&rdquo; and approve the routine. The result arrives in the same chat. Anything that needs approval waits there until you&rsquo;re back. Turn routines off in Settings.</p>
        <h2 id="credits">Credits</h2>
        <p>AI work uses credits, and one credit covers one US cent of what the AI providers charge. Short questions use a few. Long research uses many. The app always shows what you have left. <Link href="/pricing">See plans</Link>.</p>
        <h2 id="limits">What it can&rsquo;t do</h2>
        <ul>
          <li>Charge or refund anyone, sign contracts, register a company or place ads. It prepares those, and you finish them.</li>
          <li>Read your bank account, run payroll or file taxes.</li>
          <li>Be right every time. Check anything that matters, and ask a professional about law, tax and health.</li>
        </ul>
      </PageBody>
      <Closing location="docs" />
    </>
  );
}
