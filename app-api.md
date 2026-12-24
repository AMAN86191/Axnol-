# Axnol App API

All APIs the mobile app needs, with payloads and responses.

- **Base URL (live):** `https://axnol.tambimotors.com/api`
- **Last updated:** 16 December 2026

## Contents

1. [Basics](#1-basics)
2. [All endpoints at a glance](#2-all-endpoints-at-a-glance)
3. [Register, OTP, login](#3-register-otp-login)
4. [Password](#4-password)
5. [Profile and transport](#5-profile-and-transport)
6. [Home: sliders, industries, categories](#6-home-sliders-industries-categories)
7. [Products](#7-products)
8. [Discounts (offers)](#8-discounts-offers)
9. [Cart](#9-cart)
10. [Wishlist](#10-wishlist)
11. [Orders and proforma invoices](#11-orders-and-proforma-invoices)
12. [Contracts](#12-contracts)
13. [About us, Mission & Vision](#13-about-us-mission--vision)
14. [Delete account](#14-delete-account)
15. [Push notifications](#15-push-notifications)

---

## 1. Basics

### Headers

Send on **every** request:

```
Accept: application/json
Content-Type: application/json
```

Send on every request that needs login:

```
Authorization: Bearer {token}
```

The `token` comes from `POST /register` or `POST /login`.

### Response format

Success:

```json
{ "status": true, "message": "...", "data": { } }
```

`message` or `data` is left out when there is nothing to say or return.

Error from the app logic:

```json
{ "status": false, "message": "Invalid OTP." }
```

Validation error (`422`), with messages per field:

```json
{
  "message": "Please enter a valid 6-digit pincode.",
  "errors": {
    "pincode": ["Please enter a valid 6-digit pincode."]
  }
}
```

### Status codes

| Code | Meaning | What the app should do |
|---|---|---|
| 200, 201 | Success | |
| 401 | Not logged in, or token is no longer valid | Go to the login screen |
| 403 | Account is pending approval or deactivated | Show `message` |
| 404 | Not found, or it belongs to another user | |
| 422 | Validation failed, or the action is not allowed right now | Show `message` / `errors` |
| 429 | Too many requests or too many wrong OTPs | Ask the user to wait |
| 502, 503 | An email could not be sent | Show `message`, allow retry |

### User status and user type

These are two different fields on the user object.

| Field | Values | Meaning |
|---|---|---|
| `status` | `pending`, `active`, `inactive` | Can this person use the app? Only `active` can. |
| `type` | `normal`, `dealer` | What prices and terms they get. A user becomes `dealer` when they accept a contract. |

### Access levels used in this document

| Mark | Meaning |
|---|---|
| Public | No token needed |
| Token | Token needed. Works even before OTP verification or admin approval. |
| Active | Token needed, **and** the email is verified, **and** admin has approved the user. Otherwise `403`. |

---

## 2. All endpoints at a glance

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| POST | `/register` | Public | Create an account |
| POST | `/otp/verify` | Token | Verify the email OTP |
| POST | `/otp/resend` | Token | Send a new OTP |
| POST | `/login` | Public | Log in |
| POST | `/logout` | Token | Log out |
| GET | `/user` | Token | Raw logged-in user object (prefer `/profile`) |
| POST | `/password/forgot` | Public | Email a password reset OTP |
| POST | `/password/reset` | Public | Set a new password with the OTP |
| POST | `/password/change` | Active | Change password while logged in |
| GET | `/profile` | Active | Get profile |
| PUT | `/profile` | Active | Update profile |
| PUT | `/profile/transport` | Active | Save transport preference |
| PUT | `/profile/fcm-token` | Active | Update the push notification token |
| DELETE | `/profile/image` | Active | Remove profile photo |
| GET | `/sliders` | Active | Home banners |
| GET | `/industries` | Active | Industry list |
| GET | `/industries/{id}` | Active | One industry with categories and products |
| GET | `/categories` | Active | Category list |
| GET | `/categories/{id}` | Active | One category with sub-categories and products |
| GET | `/products` | Active | Product list with filters |
| GET | `/products/{id}` | Active | Product details |
| GET | `/discounts` | Active | Offers running today for this user |
| GET | `/cart` | Active | Get cart |
| POST | `/cart` | Active | Add to cart |
| PUT | `/cart/{cart_item_id}` | Active | Change quantity |
| DELETE | `/cart/{cart_item_id}` | Active | Remove one item |
| DELETE | `/cart` | Active | Empty the cart |
| GET | `/wishlist` | Active | Get wishlist |
| POST | `/wishlist` | Active | Add to wishlist |
| DELETE | `/wishlist/{product_id}` | Active | Remove one product |
| DELETE | `/wishlist` | Active | Empty the wishlist |
| GET | `/orders` | Active | Order list, including proforma invoices |
| GET | `/orders/{id}` | Active | Order details |
| POST | `/orders/confirm` | Active | Place an order |
| GET | `/orders/{id}/invoice` | Active | Download invoice PDF |
| POST | `/orders/{id}/respond` | Active | Accept or reject a proforma invoice |
| POST | `/orders/{id}/send-to-admin` | Active | Email the invoice back to Axnol with a remark |
| GET | `/contracts` | Active | My contracts, with progress |
| GET | `/contracts/{id}` | Active | One contract |
| GET | `/contracts/{id}/pdf` | Active | Download contract PDF |
| POST | `/contracts/{id}/respond` | Active | Accept or reject a contract |
| GET | `/about-us` | Active | About us text |
| GET | `/mission-vision` | Active | Mission & Vision content |
| DELETE | `/delete/account` | Token | Delete my account |

---

## 3. Register, OTP, login

### Flow

```
POST /register            -> token + OTP sent on email
POST /otp/verify          -> email verified, status is still "pending"
   (admin approves the user in the admin panel)
POST /login               -> token, the user can now use the app
```

### `POST /register` · Public

Limit: 10 requests per minute.

| Field | Required | Rules |
|---|---|---|
| `name` | Yes | max 255 |
| `phone` | Yes | 10 digits, starts with 6-9, unique |
| `email` | Yes | valid email, unique |
| `company_name` | Yes | max 255 |
| `gst_number` | No | valid GSTIN, unique. Example `27ABCDE1234F1Z5` |
| `password` | Yes | min 8 characters |
| `password_confirmation` | Yes | same as `password` |
| `terms_accepted` | Yes | `true` |
| `fcm_token` | No | Firebase token, for push notifications |

```json
{
  "name": "Rahul Sharma",
  "phone": "9876543210",
  "email": "rahul@example.com",
  "company_name": "Sharma Traders",
  "gst_number": "08ABCDE1234F1Z5",
  "password": "secret123",
  "password_confirmation": "secret123",
  "terms_accepted": true,
  "fcm_token": "firebase-device-token"
}
```

Response `201`:

```json
{
  "status": true,
  "message": "Registered successfully. OTP sent on your email.",
  "data": {
    "token": "1|abc123...",
    "user": {
      "id": 12,
      "name": "Rahul Sharma",
      "email": "rahul@example.com",
      "phone": "9876543210",
      "status": "pending",
      "type": "normal",
      "profile_completed": false,
      "profile_pic_url": null,
      "company": {
        "company_name": "Sharma Traders",
        "gst_number": "08ABCDE1234F1Z5"
      }
    }
  }
}
```

The user object has more fields than shown (timestamps and so on).

### `POST /otp/verify` · Token

Use the token from register. The OTP is valid for 10 minutes, 5 attempts.

```json
{ "otp": "482913" }
```

Response `200`:

```json
{
  "status": true,
  "message": "Email verified. Your account is pending admin approval.",
  "data": { "user": { } }
}
```

Errors: `422` "Invalid OTP.", `422` "OTP expired. Please request a new one.", `429` "Too many wrong attempts. Please request a new OTP."

### `POST /otp/resend` · Token

No payload. Limit: 3 requests per 10 minutes.

```json
{ "status": true, "message": "OTP sent on your email." }
```

### `POST /login` · Public

Limit: 10 requests per minute. A new login logs the user out of their other devices.

| Field | Required | Rules |
|---|---|---|
| `email` | Yes | valid email |
| `password` | Yes | |
| `fcm_token` | No | Send it on every login, otherwise push notifications will not reach this phone |

```json
{
  "email": "rahul@example.com",
  "password": "secret123",
  "fcm_token": "firebase-device-token"
}
```

Response `200`:

```json
{
  "status": true,
  "message": "Logged in successfully.",
  "data": {
    "token": "2|xyz789...",
    "user": { }
  }
}
```

Errors:

| Code | Message |
|---|---|
| 401 | Invalid credentials. |
| 403 | Please verify the OTP sent on your email first. |
| 403 | Your account is pending admin approval. |
| 403 | Your account has been deactivated. Please contact support. |

### `POST /logout` · Token

No payload. This also clears the user's push token, so the phone stops receiving their notifications. Send `fcm_token` again on the next login.

```json
{ "status": true, "message": "Logged out successfully." }
```

---

## 4. Password

### `POST /password/forgot` · Public

Limit: 3 requests per 10 minutes. The response is the same whether or not the email is registered.

```json
{ "email": "rahul@example.com" }
```

```json
{ "status": true, "message": "If this email is registered, a password reset OTP has been sent." }
```

### `POST /password/reset` · Public

The OTP is valid for 10 minutes. After a reset the user must log in again.

```json
{
  "email": "rahul@example.com",
  "otp": "482913",
  "password": "newsecret123",
  "password_confirmation": "newsecret123"
}
```

```json
{ "status": true, "message": "Password reset successfully. Please log in with your new password." }
```

### `POST /password/change` · Active

The current device stays logged in. Other devices are logged out.

```json
{
  "current_password": "secret123",
  "password": "newsecret123",
  "password_confirmation": "newsecret123"
}
```

```json
{ "status": true, "message": "Password changed successfully." }
```

---

## 5. Profile and transport

### `GET /profile` · Active

```json
{
  "status": true,
  "data": {
    "user": {
      "id": 12,
      "name": "Rahul Sharma",
      "email": "rahul@example.com",
      "phone": "9876543210",
      "status": "active",
      "type": "dealer",
      "address": "12 MI Road",
      "city": "Jaipur",
      "state": "Rajasthan",
      "pincode": "302001",
      "country": "India",
      "profile_pic_url": "https://.../storage/users/profile/abc.jpg",
      "profile_completed": true,
      "transport_type": "own",
      "transporter_name": "Jaipur Roadlines",
      "transporter_phone": "9812345678",
      "transporter_gstin": null,
      "transport_notes": "Call before dispatch",
      "company": {
        "company_name": "Sharma Traders",
        "gst_number": "08ABCDE1234F1Z5"
      }
    }
  }
}
```

### `PUT /profile` · Active

Email and GST number cannot be changed from the app.

| Field | Required | Rules |
|---|---|---|
| `name` | Yes | max 255 |
| `phone` | Yes | 10 digits, starts with 6-9, unique |
| `company_name` | Yes | max 255 |
| `address` | No | max 500 |
| `city` | No | max 100 |
| `state` | No | max 100 |
| `pincode` | No | 6 digits |
| `profile_pic` | No | jpg, jpeg, png, webp, max 5 MB |

Without a photo, send JSON:

```json
{
  "name": "Rahul Sharma",
  "phone": "9876543210",
  "company_name": "Sharma Traders",
  "address": "12 MI Road",
  "city": "Jaipur",
  "state": "Rajasthan",
  "pincode": "302001"
}
```

> **With a photo:** PHP cannot read a file from a real `PUT` request. Send `POST /profile` as `multipart/form-data` and add the field `_method` with the value `PUT`.

```json
{
  "status": true,
  "message": "Profile updated successfully.",
  "data": { "user": { } }
}
```

### `PUT /profile/transport` · Active

Show the "Complete your profile" screen while `profile_completed` is `false`. Saving this makes it `true`.

| Field | Required | Rules |
|---|---|---|
| `transport_type` | Yes | `axnol` or `own` |
| `transporter_name` | Only if `own` | max 255 |
| `transporter_phone` | Only if `own` | 7-20 characters: digits, spaces, `-`, optional leading `+` |
| `transporter_gstin` | No | valid GSTIN |
| `transport_notes` | No | max 1000 |

User wants Axnol's transport:

```json
{ "transport_type": "axnol" }
```

User has their own transporter:

```json
{
  "transport_type": "own",
  "transporter_name": "Jaipur Roadlines",
  "transporter_phone": "9812345678",
  "transporter_gstin": "08ABCDE1234F1Z5",
  "transport_notes": "Call before dispatch"
}
```

```json
{
  "status": true,
  "message": "Transport preference saved.",
  "data": { "user": { } }
}
```

### `DELETE /profile/image` · Active

No payload. Returns `404` if there is no photo.

```json
{
  "status": true,
  "message": "Profile image removed successfully.",
  "data": { "user": { } }
}
```

---

## 6. Home: sliders, industries, categories

All are `GET`, **Active**, no payload.

### `GET /sliders`

```json
{
  "status": true,
  "data": {
    "sliders": [
      {
        "id": 1,
        "title": "Engine Oils",
        "tag_line": "Built to last",
        "description": "...",
        "button": "View products",
        "navigation_link": "https://...",
        "second_button": "Brochure",
        "second_button_pdf_url": "https://.../brochure.pdf",
        "image_url": "https://.../slider.jpg"
      }
    ]
  }
}
```

### `GET /industries`

```json
{
  "status": true,
  "data": {
    "industries": [
      {
        "id": 3,
        "title": "Automotive",
        "description": "...",
        "btn_text": "Explore",
        "btn_link": "https://...",
        "image_url": "https://.../industry.jpg",
        "brochure_url": "https://.../brochure.pdf"
      }
    ]
  }
}
```

### `GET /industries/{id}`

The industry fields above, plus its categories, each with sub-categories, each with products. A product here has the same shape as in [product details](#get-productsid).

```json
{
  "status": true,
  "data": {
    "id": 3,
    "title": "Automotive",
    "categories": [
      {
        "id": 5,
        "title": "Engine Oil",
        "icon_url": "https://.../icon.png",
        "sub_categories": [
          { "id": 9, "title": "Diesel", "icon_url": null, "products": [ ] }
        ]
      }
    ]
  }
}
```

### `GET /categories`

```json
{
  "status": true,
  "data": {
    "categories": [
      { "id": 5, "title": "Engine Oil", "icon_url": "https://.../icon.png" }
    ]
  }
}
```

### `GET /categories/{id}`

If `has_sub_categories` is `true`, show `sub_categories`, each with its own `products`. If it is `false`, show the top-level `products`.

```json
{
  "status": true,
  "data": {
    "id": 5,
    "title": "Engine Oil",
    "icon_url": "https://.../icon.png",
    "has_sub_categories": true,
    "sub_categories": [
      { "id": 9, "title": "Diesel", "icon_url": null, "products": [ ] }
    ],
    "products": [ ]
  }
}
```

---

## 7. Products

### How to show prices

Every pack size in `rate_charts` has:

| Field | Type | Meaning |
|---|---|---|
| `price` | **string**, e.g. `"1000.00"` | List price of one pack |
| `final_price` | **number**, e.g. `900` | What **this user** pays for one pack |
| `discount_label` | string or `null` | Name of the discount, e.g. `"Diwali Offer"` |

- `final_price` lower than `price`: show `price` crossed out and `final_price` next to it.
- Otherwise: show `price` only.
- Note that `price` is a string and `final_price` is a number. Parse both before comparing.
- Offers with a minimum order amount, and dealer prices that change after the target is reached, depend on the whole order. **Always take totals from the cart or order response; do not calculate them in the app.**

### `GET /products` · Active

15 products per page. All query parameters are optional.

| Query | Values |
|---|---|
| `category_id` | category id |
| `sub_category_id` | sub-category id |
| `industry_id` | industry id |
| `sort` | `latest` (default), `price_asc`, `price_desc` |
| `page` | page number |

Example: `GET /products?category_id=5&sort=price_asc&page=1`

```json
{
  "status": true,
  "data": {
    "filters": {
      "categories": [
        {
          "id": 5,
          "title": "Engine Oil",
          "icon_url": "https://.../icon.png",
          "sub_categories": [ { "id": 9, "title": "Diesel", "icon_url": null } ]
        }
      ]
    },
    "products": [
      {
        "id": 21,
        "name": "Axnol Super 15W40",
        "thumbnail_url": "https://.../thumb.jpg",
        "starting_price": "1000.00",
        "rate_charts": [
          {
            "rate_chart_id": 44,
            "unit": "Litre",
            "qty": 5,
            "price": "1000.00",
            "final_price": 900,
            "discount_label": "Diwali Offer"
          }
        ]
      }
    ],
    "pagination": { "current_page": 1, "per_page": 15, "total": 42, "last_page": 3 }
  }
}
```

### `GET /products/{id}` · Active

```json
{
  "status": true,
  "data": {
    "id": 21,
    "name": "Axnol Super 15W40",
    "description": "...",
    "extra_information": "...",
    "thumbnail_url": "https://.../thumb.jpg",
    "image_urls": ["https://.../1.jpg", "https://.../2.jpg"],
    "technical_datasheet_name": "Technical Datasheet",
    "technical_datasheet_url": "https://.../tds.pdf",
    "msds_name": "MSDS",
    "msds_url": "https://.../msds.pdf",
    "brochure_url": null,
    "rate_charts": [
      {
        "rate_chart_id": 44,
        "unit": "Litre",
        "qty": 5,
        "price": "1000.00",
        "final_price": 900,
        "discount_label": "Diwali Offer"
      }
    ],
    "industry_id": 3,
    "category_id": 5,
    "sub_category_id": 9,
    "industry": { "id": 3, "title": "Automotive" },
    "category": { "id": 5, "title": "Engine Oil" },
    "sub_category": { "id": 9, "title": "Diesel" }
  }
}
```

---

## 8. Discounts (offers)

### `GET /discounts` · Active

Offers running today for the logged-in user. Use it for offer banners. Prices in products, cart and orders already include the discount, so the app never applies these itself.

Discounts do not add up. The user gets whichever is better for them: their contract discount or the best offer.

```json
{
  "status": true,
  "data": {
    "discounts": [
      {
        "id": 2,
        "name": "Diwali Offer",
        "module": "special_offer",
        "module_label": "Special Offer",
        "value_type": "percent",
        "value": 10,
        "label": "10% off",
        "applies_to": "categories",
        "categories": [ { "id": 5, "name": "Engine Oil" } ],
        "products": [],
        "min_order_amount": 5000,
        "starts_at": "2026-10-20",
        "ends_at": "2026-11-15"
      }
    ]
  }
}
```

| Field | Values |
|---|---|
| `module` | `annual`, `monthly`, `special_offer`, `stock_clearance` |
| `value_type` | `percent` (value is a %), `flat` (value is ₹ off each pack) |
| `applies_to` | `all`, `categories`, `products` |

---

## 9. Cart

Every cart endpoint returns the **full cart**, so the app can refresh the screen from the response.

### `GET /cart` · Active

```json
{
  "status": true,
  "data": {
    "items": [
      {
        "id": 7,
        "product_id": 21,
        "name": "Axnol Super 15W40",
        "thumbnail_url": "https://.../thumb.jpg",
        "rate_chart_id": 44,
        "size": "Litre",
        "qty": 2,
        "unit_price": 900,
        "original_unit_price": 1000,
        "discount_label": "Diwali Offer",
        "line_total": 1800
      }
    ],
    "total_items": 1,
    "total_qty": 2,
    "total_price": 1800,
    "discount_total": 200,
    "gst_rate": 18,
    "gst_amount": 324,
    "grand_total": 2124
  }
}
```

| Field | Meaning |
|---|---|
| `unit_price` | Price of one pack after discount |
| `original_unit_price` | Price of one pack before discount |
| `total_price` | Sum of the items after discount, before GST |
| `discount_total` | How much the user saves |
| `grand_total` | `total_price` + GST |

`unit_price`, `line_total`, `total_price`, `gst_amount` and `grand_total` can be `null` when a product has no price set.

### `POST /cart` · Active

Adding a product and size that is already in the cart increases its quantity.

| Field | Required | Rules |
|---|---|---|
| `product_id` | Yes | |
| `rate_chart_id` | Yes, if the product has sizes | from the product's `rate_charts` |
| `qty` | Yes | 1 to 100000 |

```json
{
  "product_id": 21,
  "rate_chart_id": 44,
  "qty": 2
}
```

Response `201`: `"message": "Added to cart."` + full cart.

### `PUT /cart/{cart_item_id}` · Active

`cart_item_id` is `items[].id` from the cart. `qty` is the new total quantity.

```json
{ "qty": 5 }
```

Response `200`: `"message": "Cart updated."` + full cart.

### `DELETE /cart/{cart_item_id}` · Active

No payload. Response: `"message": "Removed from cart."` + full cart.

### `DELETE /cart` · Active

No payload. Response: `"message": "Cart cleared."` + full cart.

---

## 10. Wishlist

Every wishlist endpoint returns the **full wishlist**.

### `GET /wishlist` · Active

```json
{
  "status": true,
  "data": {
    "items": [
      {
        "id": 21,
        "name": "Axnol Super 15W40",
        "thumbnail_url": "https://.../thumb.jpg",
        "starting_price": "1000.00",
        "rate_charts": [
          {
            "rate_chart_id": 44,
            "unit": "Litre",
            "qty": 5,
            "price": "1000.00",
            "final_price": 900,
            "discount_label": "Diwali Offer"
          }
        ],
        "wishlist_item_id": 3
      }
    ],
    "total_items": 1
  }
}
```

### `POST /wishlist` · Active

Adding the same product twice is fine.

```json
{ "product_id": 21 }
```

Response `201`: `"message": "Added to wishlist."` + full wishlist.

### `DELETE /wishlist/{product_id}` · Active

The id in the URL is the **product id**, not `wishlist_item_id`. Returns `404` if the product is not in the wishlist.

### `DELETE /wishlist` · Active

No payload. Response: `"message": "Wishlist cleared."`

---

## 11. Orders and proforma invoices

There are two kinds of order, told apart by `source`:

| `source` | What it is |
|---|---|
| `app` | The user placed it from the app |
| `admin` | Axnol created it and sent it to the user as a proforma invoice. The user can accept or reject it. |

| Field | Values |
|---|---|
| `status` | `pending`, `placed`, `shipped`, `delivered`, `cancelled` |
| `payment_status` | `paid`, `unpaid` |
| `dealer_response` | `null`, `accepted`, `rejected` |
| `can_respond` | `true`: show the **Accept** and **Reject** buttons |
| `awaiting_approval` | `true`: the order is above the dealer's contract target and waits for Axnol to approve it |

### `GET /orders` · Active

15 per page. All query parameters are optional.

| Query | Values |
|---|---|
| `status` | `pending`, `placed`, `shipped`, `delivered`, `cancelled` |
| `payment_status` | `paid`, `unpaid` |
| `page` | page number |

```json
{
  "status": true,
  "data": {
    "orders": [
      {
        "id": 58,
        "invoice_number": "AXNOL/26-27/58",
        "status": "pending",
        "payment_status": "unpaid",
        "source": "admin",
        "can_respond": true,
        "dealer_response": null,
        "dealer_remark": null,
        "responded_at": null,
        "invoice_pdf_url": "https://axnol.tambimotors.com/api/orders/58/invoice",
        "subtotal": 1800,
        "gst_rate": 18,
        "gst_amount": 324,
        "total_amount": 2124,
        "discount_total": 200,
        "awaiting_approval": false,
        "total_qty": 2,
        "items": [
          {
            "product_id": 21,
            "product_name": "Axnol Super 15W40",
            "description": null,
            "packages": null,
            "hsn_code": "27101980",
            "thumbnail_url": "https://.../thumb.jpg",
            "rate_chart_id": 44,
            "product_size": 5,
            "unit": "Litre",
            "qty": 2,
            "unit_price": 900,
            "line_total": 1800,
            "original_price": 1000,
            "discount_label": "Diwali Offer",
            "discount": 200
          }
        ],
        "created_at": "2026-12-16T10:30:00+00:00"
      }
    ],
    "pagination": { "current_page": 1, "per_page": 15, "total": 6, "last_page": 1 }
  }
}
```

In an item, `unit_price` is the price charged. `original_price` is the list price, or `null` if there was no discount. `discount` is the total saved on that line.

### `GET /orders/{id}` · Active

Returns `data.order` with all the fields above, plus:

```json
{
  "user_id": 12,
  "remark": "Deliver before Friday",
  "company_name": "Sharma Traders",
  "phone": "9876543210",
  "email": "rahul@example.com",
  "address": "12 MI Road",
  "city": "Jaipur",
  "state": "Rajasthan",
  "pincode": "302001",
  "country": "India",
  "updated_at": "2026-12-16T10:30:00+00:00"
}
```

### `POST /orders/confirm` · Active

Places the order. Limit: 10 requests per minute. Prices and discounts are calculated on the server; do not send prices.

| Field | Required | Rules |
|---|---|---|
| `items` | No | **Leave it out to order the whole cart** (the cart is then emptied). Send it for "Buy now". Max 100 items. |
| `items[].product_id` | Yes, if `items` is sent | |
| `items[].rate_chart_id` | Yes, if the product has sizes | |
| `items[].qty` | Yes, if `items` is sent | 1 to 100000 |
| `address` | Yes | max 500 |
| `city` | Yes | max 100 |
| `state` | Yes | max 100 |
| `pincode` | Yes | 6 digits |
| `company_name` | No | defaults to the profile's company |
| `phone` | No | 10 digits, starts with 6-9. Defaults to the profile's phone |
| `remark` | No | max 1000 |

Order the cart:

```json
{
  "address": "12 MI Road",
  "city": "Jaipur",
  "state": "Rajasthan",
  "pincode": "302001",
  "remark": "Deliver before Friday"
}
```

Buy now:

```json
{
  "items": [
    { "product_id": 21, "rate_chart_id": 44, "qty": 2 }
  ],
  "address": "12 MI Road",
  "city": "Jaipur",
  "state": "Rajasthan",
  "pincode": "302001"
}
```

Response `201`:

```json
{
  "status": true,
  "message": "Order confirmed. Our team will review it shortly.",
  "data": { "order": { } }
}
```

`order` has the same shape as `GET /orders/{id}`. Error: `422` "Your cart is empty."

### `GET /orders/{id}/invoice` · Active

Downloads the invoice as a PDF file (not JSON). Send the `Authorization` header with it. The URL is also given as `invoice_pdf_url` on every order.

### `POST /orders/{id}/respond` · Active

Accept or reject a proforma invoice. Works only while `can_respond` is `true`, and only once. A rejected order becomes `cancelled`.

| Field | Required | Rules |
|---|---|---|
| `response` | Yes | `accepted` or `rejected` |
| `remark` | Only when rejecting | max 1000. Optional when accepting. |

Accept:

```json
{ "response": "accepted" }
```

Accept with a note:

```json
{ "response": "accepted", "remark": "Please dispatch on Monday" }
```

Reject:

```json
{ "response": "rejected", "remark": "Price is too high" }
```

Response `200`:

```json
{
  "status": true,
  "message": "Invoice accepted.",
  "data": { "order": { } }
}
```

Error: `422` "This invoice is not waiting for your answer."

### `POST /orders/{id}/send-to-admin` · Active

Emails the invoice PDF, with the user's remark, to Axnol. It does **not** accept or reject the invoice. The server attaches the PDF itself, so the app does not upload a file. Only for orders with `source: "admin"`. Limit: 5 requests per minute.

```json
{ "remark": "Can you reduce the price of the 5L pack?" }
```

`remark` is optional, max 1000.

```json
{ "status": true, "message": "Invoice sent to Axnol." }
```

Error: `502` "The invoice could not be sent. Please try again later."

---

## 12. Contracts

### Flow

```
Axnol sends a contract          -> push "contract_sent", state "sent"
User opens it, reads the PDF    -> GET /contracts/{id}/pdf
User accepts (terms checkbox)   -> POST /contracts/{id}/respond  -> user.type becomes "dealer"
   or rejects (with a reason)   -> user.type stays "normal"
User buys during the contract   -> progress_percent goes up
```

### `state` values

Use `state` for the label on the screen.

| `state` | Show as |
|---|---|
| `sent` | Waiting for your answer |
| `upcoming` | Accepted, starts later |
| `active` | Running, target not reached yet |
| `achieved` | Running, target reached |
| `completed` | Ended, target reached |
| `possible_breach` | Ended, target not reached |
| `breached` | Closed by Axnol as breached |
| `rejected` | Rejected by the user |

### `GET /contracts` · Active

```json
{
  "status": true,
  "data": {
    "contracts": [
      {
        "id": 5,
        "contract_number": "AXNOL/CON/26-27/5",
        "status": "accepted",
        "state": "active",
        "achieved_amount": 350000,
        "remaining_amount": 650000,
        "progress_percent": 35,
        "days_left": 214,
        "can_respond": false,
        "target_amount": 1000000,
        "start_date": "2026-07-18",
        "end_date": "2027-07-18",
        "discount_percent": 5,
        "above_target_rule": "percent",
        "above_target_percent": 3,
        "terms": "1. The dealer agrees to ...",
        "pdf_url": "https://axnol.tambimotors.com/api/contracts/5/pdf",
        "sent_at": "2026-07-10T09:15:00+00:00",
        "responded_at": "2026-07-12T11:40:00+00:00",
        "reject_reason": null
      }
    ]
  }
}
```

| Field | Meaning |
|---|---|
| `can_respond` | `true`: show the **Accept** and **Reject** buttons |
| `achieved_amount` | Purchased so far in the contract period, before GST |
| `remaining_amount` | Left to reach the target |
| `progress_percent` | 0 to 100, for the progress bar |
| `days_left` | Days until `end_date`, `0` once it has ended |
| `above_target_rule` | After the target is reached: `same` (same discount), `percent` (`above_target_percent` applies), `none` (no discount), `approval` (order waits for Axnol's approval) |

### `GET /contracts/{id}` · Active

Same object, under `data.contract`.

### `GET /contracts/{id}/pdf` · Active

Downloads the PDF file (not JSON). Send the `Authorization` header with it.

### `POST /contracts/{id}/respond` · Active

Works only once, while `can_respond` is `true`. Limit: 20 requests per minute.

| Field | Required | Rules |
|---|---|---|
| `response` | Yes | `accepted` or `rejected` |
| `terms_accepted` | Only when accepting | `true` (the terms checkbox) |
| `reason` | Only when rejecting | max 1000 |

Accept:

```json
{ "response": "accepted", "terms_accepted": true }
```

Reject:

```json
{ "response": "rejected", "reason": "The target is too high for us" }
```

Response `200`:

```json
{
  "status": true,
  "message": "Contract accepted. You are now an Axnol dealer.",
  "data": {
    "contract": { },
    "user_type": "dealer"
  }
}
```

After an accept, prices change for this user. Reload products and the cart.

Errors (`422`): "This contract is not waiting for your answer.", "This contract has expired. Please contact Axnol.", "You already have a running contract."

---

## 13. About us, Mission & Vision

Both are `GET`, **Active**, no payload. Both return `404` if the content is not published.

### `GET /about-us`

```json
{
  "status": true,
  "data": { "description": "..." }
}
```

### `GET /mission-vision`

```json
{
  "status": true,
  "data": {
    "title": "Mission & Vision",
    "slug": "mission-vision",
    "mission": {
      "eyebrow": "...", "heading": "...", "subheading": "...",
      "description": "...", "image": "https://...", "image_alt": "..."
    },
    "strategic_pillars": {
      "eyebrow": "...", "heading": "...",
      "items": [
        { "title": "...", "short_description": "...", "icon": "...", "image": "https://...", "sort_order": 1 }
      ]
    },
    "vision": {
      "eyebrow": "...", "heading": "...", "subheading": "...",
      "description": "...", "image": "https://...", "image_alt": "...",
      "ambitions": [
        { "title": "...", "short_description": "...", "icon": "...", "image": "https://...", "sort_order": 1 }
      ]
    },
    "future_goals": {
      "eyebrow": "...", "heading": "...",
      "items": [
        { "title": "...", "description": "...", "image": "https://...", "sort_order": 1 }
      ]
    },
    "roadmap": {
      "eyebrow": "...", "heading": "...",
      "items": [
        { "milestone_label": "2027", "title": "...", "description": "...", "icon": "...", "image": "https://...", "sort_order": 1 }
      ]
    },
    "commitment": {
      "eyebrow": "...", "heading": "...", "description": "...",
      "image": "https://...", "button_text": "...", "button_url": "https://..."
    }
  }
}
```

---

## 14. Delete account

### `DELETE /delete/account` · Token

Show a confirmation dialog first, then send `confirm: true`. Limit: 3 requests per 10 minutes.

```json
{ "confirm": true }
```

```json
{ "status": true, "message": "Your account has been deleted." }
```

It is refused with `422` when you have a running contract with Axnol: "You have a running contract with Axnol. Please contact us to delete your account."

---

## 15. Push notifications

The app sends its Firebase token as `fcm_token` in `POST /register` and `POST /login`. When Firebase gives the app a new token later, send it with the API below.

### `PUT /profile/fcm-token` · Active

Call it from Firebase's token refresh listener (`onTokenRefresh`) while the user is logged in.

```json
{ "fcm_token": "new-firebase-device-token" }
```

`fcm_token` is required, max 255 characters.

```json
{ "status": true, "message": "Push token updated." }
```

### Notification types

When the user taps a notification, read `type` from the notification's `data` and open the right screen. All values in `data` arrive as **strings**.

| `type` | When | Other data | Open |
|---|---|---|---|
| `order_sent` | Axnol sent a proforma invoice | `order_id` | Order details |
| `contract_sent` | Axnol sent a contract | `contract_id` | Contract details, with Accept / Reject |
| `contract_reminder` | 30, 15 and 7 days before a contract ends | `contract_id` | Contract details |
| `contract_extended` | Axnol extended a contract | `contract_id` | Contract details |
