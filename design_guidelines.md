# SmartInvoice Design Guidelines

## Design Approach: Modern SaaS Productivity System

**Selected Framework**: Material Design principles combined with modern SaaS patterns from Linear, Stripe, and Notion
**Rationale**: SmartInvoice is a utility-focused business application requiring clarity, professionalism, and efficient data handling. Material Design provides excellent patterns for data-dense interfaces while maintaining visual hierarchy and usability.

---

## Typography System

**Font Stack**: 
- Primary: 'Inter' (via Google Fonts) - UI, body text, data tables
- Display: 'Inter' at heavier weights (600-700) for headings

**Type Scale**:
- Page Titles: text-3xl font-semibold (invoices, clients, dashboard headers)
- Section Headers: text-xl font-semibold 
- Card Titles: text-lg font-medium
- Body Text: text-base font-normal
- Metadata/Labels: text-sm font-medium (form labels, table headers)
- Helper Text: text-sm (secondary info, timestamps)
- Data Values: text-base font-medium (invoice amounts, totals)
- Large Numbers (KPIs): text-4xl font-bold

---

## Layout System

**Spacing Primitives**: Consistent use of Tailwind units: **2, 3, 4, 6, 8, 12, 16, 20**

**Application Structure**:

**Desktop Layout**:
- Fixed sidebar: w-64, full height with company branding at top
- Main content area: ml-64 with max-w-7xl container
- Header bar: sticky top-0 with page title, search, and user menu
- Content padding: p-6 to p-8 for main sections

**Tablet Layout** (md breakpoint):
- Collapsible sidebar: transforms to overlay drawer
- Hamburger menu icon in header
- Content: p-4 to p-6

**Mobile Layout**:
- No sidebar visible
- Bottom navigation bar: fixed bottom-0, h-16 with 4-5 primary nav items
- Top header: sticky with page title and menu icon
- Content: p-4, full-width cards

**Grid Systems**:
- Dashboard KPI cards: grid-cols-1 md:grid-cols-2 lg:grid-cols-4 with gap-4
- Client/Invoice lists: Single column with gap-3
- Form layouts: grid-cols-1 md:grid-cols-2 with gap-4 for paired inputs
- Report charts: grid-cols-1 lg:grid-cols-2 with gap-6

---

## Component Library

### Navigation Components

**Sidebar Navigation**:
- Logo area: p-6 with h-12 logo height
- Nav items: flex items-center gap-3, px-4 py-3, rounded-lg
- Icon size: w-5 h-5
- Active state: distinct visual treatment with left border accent
- Section groups with text-xs uppercase labels (mb-2, mt-6)

**Mobile Bottom Nav**:
- Height: h-16, safe-area-inset-bottom padding
- Icons: w-6 h-6, centered with text-xs labels below
- Items: Dashboard, Invoices, Clients, More

**Top Header Bar**:
- Height: h-16, border-b
- Search bar: max-w-md with icon prefix
- Right section: notifications bell, user avatar (rounded-full, w-8 h-8)

### Data Display Components

**Cards**:
- Standard card: rounded-lg, border, p-6, shadow-sm
- Compact card: p-4 for list items
- Interactive cards: hover:shadow-md transition

**Tables**:
- Header: border-b-2, py-3, text-sm font-medium, text-left
- Rows: border-b, py-4, hover background treatment
- Alternating row treatment for long tables
- Responsive: Stack to card layout on mobile with labeled values

**Status Badges**:
- Size: px-3 py-1, rounded-full, text-xs font-medium
- States: Draft, Sent, Paid, Overdue, Accepted, Rejected
- Invoice status prominently displayed with icon prefix

**KPI Cards** (Dashboard):
- Large number display: text-3xl font-bold
- Label: text-sm
- Trend indicator: small icon with percentage, text-sm
- Spacing: p-6, rounded-lg border

### Form Components

**Input Fields**:
- Height: h-11 for standard inputs
- Padding: px-4, rounded-lg, border
- Labels: text-sm font-medium, mb-2
- Helper text: text-sm, mt-1
- Error states: border treatment with error message below

**Select Dropdowns**:
- Consistent h-11 height
- Custom styling with chevron icon
- Client/Item selectors with search capability

**Invoice/Estimate Builder**:
- Line items table with add/remove rows
- Columns: Item, Description, Qty, Rate, Amount
- Subtotal, Tax, Discount, Total sections with right alignment
- Add Item button: prominent, with plus icon

**Form Layouts**:
- Two-column grid for paired inputs (md:grid-cols-2)
- Full-width for text areas and complex inputs
- Action buttons: sticky or fixed at bottom (mobile) with gap-3

### Action Components

**Primary Buttons**:
- Height: h-11, px-6, rounded-lg
- Font: text-base font-medium
- Icons: 16px, mr-2 for prefix icons

**Secondary Buttons**:
- Same size, border treatment

**Icon Buttons**:
- Size: w-9 h-9, rounded-lg
- Common actions: edit, delete, download, share

**Floating Action Button** (Mobile):
- Position: fixed bottom-20 right-4 (above bottom nav)
- Size: w-14 h-14, rounded-full, shadow-lg
- Primary action: Create Invoice

### Specialized Components

**PDF Preview Panel**:
- Modal overlay with max-w-4xl
- Preview area with controls: download, email, print
- A4 ratio preview: aspect-[1/1.414]

**Chart Containers** (Dashboard/Reports):
- Padding: p-6, rounded-lg, border
- Chart area: min-h-[300px] lg:min-h-[400px]
- Chart.js: Line charts for revenue, bar charts for comparisons
- Legend: bottom placement

**Client/Invoice List Items**:
- Flex layout: justify-between items-center
- Left: Name/Number (font-medium) with metadata below (text-sm)
- Right: Amount (font-semibold) with status badge
- Spacing: py-4 between items

**Settings Sections**:
- Accordion-style sections with headers
- Company Profile: logo upload (w-32 h-32), form fields
- Template customization: color picker stub, logo position options
- Integration cards: icon, title, status, configure button

---

## Responsive Behavior

**Breakpoint Strategy**:
- Mobile-first approach
- sm: 640px (large phones)
- md: 768px (tablets)
- lg: 1024px (desktop)
- xl: 1280px (large desktop)

**Key Adaptations**:
- Tables → Cards on mobile with labeled values
- Multi-column grids → Single column stacks
- Sidebar → Bottom nav + drawer
- Inline forms → Stacked forms
- Side-by-side previews → Sequential views

---

## Page-Specific Layouts

**Dashboard**:
- KPI grid at top (4 cards)
- Charts section: 2-column grid on desktop
- Quick actions cards below charts
- Recent invoices list

**Invoice List**:
- Search/filter bar: sticky top, with status tabs
- Action button: Create Invoice (top-right desktop, FAB mobile)
- List items with amount and status prominently displayed

**Invoice Create/Edit**:
- Form sections: Client Selection, Line Items, Totals, Notes
- Sticky preview panel (desktop): right sidebar showing invoice preview
- Mobile: Sequential form with preview button opening modal

**Reports Page**:
- Filter controls: date range, client selector (sticky top)
- Summary cards grid
- Chart visualizations
- Export CSV button: top-right

---

## Icon Library

**Selected Library**: Heroicons (outline for navigation, solid for emphasis)
**Common Icons**:
- Dashboard, Users, FileText, CreditCard, Receipt, Settings
- Plus, Edit, Trash, Download, Send, Filter, Search

---

## Interaction Patterns

**Minimal Animation**:
- Transitions: transition-colors duration-200 for hovers
- Page transitions: Simple opacity fade
- Modal/drawer: slide-in animation (300ms)

**Loading States**:
- Skeleton screens for data tables and cards
- Spinner for button actions
- Progress bar for file uploads

---

## Accessibility Standards

- All interactive elements: min-h-11 (44px touch target)
- Form inputs: Consistent labeling and error messaging
- Focus states: Visible outline treatment (ring-2)
- ARIA labels for icon-only buttons
- Keyboard navigation support for all interactions

---

This design system creates a professional, data-friendly interface that balances visual polish with functional clarity, perfect for a business-critical invoicing application.