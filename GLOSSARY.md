# MVP Ecommerce

Single-seller online store selling physical goods in one country and one currency. Customers and Guests can buy; payment is online only.

## Language

**Store**:
The single seller operating the shop. There is exactly one Store; no other sellers exist.
_Avoid_: Marketplace, vendor, merchant

**Customer**:
A registered, logged-in user who can place Orders.
_Avoid_: Buyer, client, member

**Admin**:
A registered user who manages the Store (products, orders, users).
_Avoid_: Staff, owner, superuser

**Guest**:
A visitor without an account. Browsing needs nothing; to keep a Cart and buy, the Guest gets an anonymous session (ADR 0005). A Guest types the Address in at checkout and gives a contact, cannot save Addresses and is never an Admin. On sign-up or sign-in the Guest's Cart and Orders move to the account.
_Avoid_: Anonymous customer, visitor

## Catalog

**Product**:
A thing the Store sells, with a name, Slug, Type, description, optional specs, images and one category. It is sold only through its Variants.
_Avoid_: Item, listing

**Archived**:
A Product or Variant the Admin has removed from sale. It is hidden from the store but never deleted, so past Orders still refer to it.
_Avoid_: Deleted, disabled, inactive

**Category**:
A flat, single-level grouping of Products. The storefront calls it a **Line** (Calm, Flow, Pulse); the code and API keep the name Category. Each Product belongs to exactly one Category, which has a name, a Slug and an optional description.
_Avoid_: Collection, department, tag

**Line**:
The storefront word for a Category.
_Avoid_: Range, series

**Type**:
What kind of thing a Product is, in free text, such as Sneakers or Slip-on. Shoppers can filter by it; it is not a Category.
_Avoid_: Kind, subcategory

**Slug**:
The unique, URL-safe name of a Category or a Product, such as `calm` or `cloud-runner`. The Admin can set it; when left out it is derived from the name. Changing a name does not change the Slug, so links keep working.
_Avoid_: Handle, permalink

**Variant**:
A specific purchasable form of a Product (for example size M, colour red), with its own SKU and stock.
_Avoid_: Option combination, child product

**Option type**:
A kind of choice a Variant differs by, such as Size or Colour. The Admin can add new Option types.
_Avoid_: Attribute, property

**Option value**:
One choice within an Option type, such as M or Red. Each Variant has one Option value per Option type of its Product.
_Avoid_: Attribute value

**SKU**:
The unique identifier of a Variant.
_Avoid_: Product code, item number

**Stock**:
The count of units of a Variant available to sell.
_Avoid_: Inventory, quantity on hand

## Ordering

**Cart**:
The Customer's or Guest's saved selection of Variants and quantities, kept on the server. Each has one.
_Avoid_: Basket, bag

**Order**:
A Customer's or Guest's confirmed purchase of one or more Variants, created at checkout and paid online. It records when it was paid (`paidAt`).
_Avoid_: Purchase, transaction

**Contact**:
The email and phone an Order was placed with. Every email about the Order goes to the contact email, and Track order matches on either. A Guest gives both at checkout; a Customer who leaves them out gets their account email and profile phone, else the recipient's phone.
_Avoid_: Customer email, buyer details

**Track order**:
Finding an Order without signing in, by its Order number plus its contact email or phone. A wrong contact and an unknown number get the same answer.
_Avoid_: Order lookup, order status check

**Order number**:
The human-readable identifier of an Order, `RK-YYMMDD-NNNN` on the Jakarta day it was placed (for example `RK-261125-0001`), shown to Customers and used as the payment invoice number. Orders placed before the Raku redesign keep their `ORD-YYYYMMDD-NNNN` numbers.
_Avoid_: Order ID, invoice ID, reference

**Order total**:
The sum of an Order's items plus the Shipping fee. Prices include tax; there is no separate tax line.
_Avoid_: Grand total, amount due

**Order item**:
One line of an Order. It stores a copy of the Variant's name, SKU, options, image and unit price as they were at checkout, so later edits to the Product never change the Order.
_Avoid_: Line (that is a Category), cart item

**Order status**:
Where an Order is in its life: `pending_payment`, `paid`, `shipped`, `completed`, `cancelled`, or `expired`. An Order can be cancelled only before it is `shipped`; `expired` means unpaid past its deadline. A `shipped` Order becomes `completed` when the Customer confirms receipt, the Admin completes it, or 7 days pass.
_Avoid_: State, stage

**Payment window**:
The 24 hours after an Order is placed in which it can be paid. Past it, an unpaid Order expires and its Reservation is released. The deadline (`payBefore`) is shown only while the Order is `pending_payment`.
_Avoid_: Timeout, grace period

**Payment method**:
The kind of payment the Customer picks at checkout: `qris`, `ewallet`, `va` (virtual account) or `card`. The payment page offers only that kind, and "Pay now" reuses it. Orders placed before it was asked have none.
_Avoid_: Payment type, channel

**Reservation**:
A temporary hold on Stock for an Order that is `pending_payment`, released if the Order is cancelled or expires.
_Avoid_: Lock, allocation

**Address**:
A delivery location saved in a Customer's address book, with an optional district and an optional note for the courier. The Address chosen or typed in at checkout is copied onto the Order.
_Avoid_: Location, shipping details

**Province**:
The Indonesian province of an Address, such as Jawa Barat. In code the field is `region`.
_Avoid_: State, region (in UI copy)

**Shipping fee**:
The flat amount added to every Order for delivery, set by the Admin. Each Order keeps the fee it was charged.
_Avoid_: Delivery charge, postage
