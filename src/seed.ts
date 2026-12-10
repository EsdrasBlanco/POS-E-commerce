import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcryptjs';
import { PrismaClient } from './generated/prisma/client.js';
import {
  CashSessionStatus,
  MovementType,
  OrderChannel,
  OrderStatus,
  PaymentMethod,
  Role,
} from './generated/prisma/enums.js';

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL!,
});
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('Starting POS & E-commerce database seed...');

  const existingReceipt = await prisma.posSale.findUnique({
    where: { receiptNumber: 'POS-SEED-0001' },
  });

  if (existingReceipt) {
    console.log(
      'Seed data already exists (POS-SEED-0001 found). Skipping to preserve idempotency.',
    );
    return;
  }

  const passwordHash = await bcrypt.hash('Password123!', 10);

  // 1. Seed Users across all 3 roles
  const admin = await prisma.user.upsert({
    where: { email: 'admin@shop.com' },
    update: {},
    create: {
      name: 'Elena Vance (Store Owner)',
      email: 'admin@shop.com',
      password: passwordHash,
      phone: '+15550100001',
      role: Role.ADMIN,
    },
  });

  const cashier = await prisma.user.upsert({
    where: { email: 'cashier@shop.com' },
    update: {},
    create: {
      name: 'Marcus Reed (Counter Cashier)',
      email: 'cashier@shop.com',
      password: passwordHash,
      phone: '+15550100002',
      role: Role.CASHIER,
    },
  });

  const customer1 = await prisma.user.upsert({
    where: { email: 'customer@shop.com' },
    update: {},
    create: {
      name: 'Sofia Alvarez',
      email: 'customer@shop.com',
      password: passwordHash,
      phone: '+15550100010',
      role: Role.CUSTOMER,
    },
  });

  const customer2 = await prisma.user.upsert({
    where: { email: 'lucas@customer.com' },
    update: {},
    create: {
      name: 'Lucas Bennett',
      email: 'lucas@customer.com',
      password: passwordHash,
      phone: '+15550100011',
      role: Role.CUSTOMER,
    },
  });

  // 2. Seed Customer Shipping Addresses
  const sofiaHomeAddress = await prisma.customerAddress.create({
    data: {
      userId: customer1.id,
      label: 'Home',
      addressLine: '742 Evergreen Terrace, Apt 3B',
      reference: 'White gate across from Central Park',
      city: 'Austin',
      isDefault: true,
    },
  });

  await prisma.customerAddress.create({
    data: {
      userId: customer1.id,
      label: 'Office',
      addressLine: '500 Congress Ave, Suite 1200',
      reference: 'Leave at ground-floor reception desk',
      city: 'Austin',
      isDefault: false,
    },
  });

  await prisma.customerAddress.create({
    data: {
      userId: customer2.id,
      label: 'Home',
      addressLine: '128 Willow Creek Drive',
      reference: 'Brick house with blue mailbox',
      city: 'Austin',
      isDefault: true,
    },
  });

  // 3. Seed Categories
  const catAudio = await prisma.category.upsert({
    where: { name: 'Electronics & Audio' },
    update: {},
    create: {
      name: 'Electronics & Audio',
      description: 'Headphones, portable speakers, and personal audio gear',
    },
  });

  const catComputing = await prisma.category.upsert({
    where: { name: 'Computer Accessories' },
    update: {},
    create: {
      name: 'Computer Accessories',
      description: 'Keyboards, mice, stands, and workstation peripherals',
    },
  });

  const catSmartHome = await prisma.category.upsert({
    where: { name: 'Smart Home' },
    update: {},
    create: {
      name: 'Smart Home',
      description: 'Connected lighting, smart plugs, and home automation',
    },
  });

  const catPower = await prisma.category.upsert({
    where: { name: 'Cables & Chargers' },
    update: {},
    create: {
      name: 'Cables & Chargers',
      description: 'GaN fast chargers, USB-C cables, and power banks',
    },
  });

  // 4. Seed Products (COMP-002 intentionally at stock = 0 to demonstrate storefront hiding)
  const headphones = await prisma.product.upsert({
    where: { sku: 'ELEC-001' },
    update: {},
    create: {
      sku: 'ELEC-001',
      name: 'Wireless ANC Over-Ear Headphones',
      description:
        'Active noise cancelling Bluetooth 5.3 headphones with 35h battery',
      imageUrl: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e',
      costPrice: '28.00',
      salePrice: '59.99',
      stock: 15,
      categoryId: catAudio.id,
    },
  });

  const speaker = await prisma.product.upsert({
    where: { sku: 'ELEC-002' },
    update: {},
    create: {
      sku: 'ELEC-002',
      name: 'Waterproof Portable Bluetooth Speaker',
      description: 'IPX7 outdoor wireless speaker with deep bass',
      imageUrl: 'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1',
      costPrice: '18.50',
      salePrice: '39.50',
      stock: 12,
      categoryId: catAudio.id,
    },
  });

  const keyboard = await prisma.product.upsert({
    where: { sku: 'COMP-001' },
    update: {},
    create: {
      sku: 'COMP-001',
      name: 'Mechanical Hot-Swap RGB Keyboard',
      description:
        '75% layout tactile mechanical keyboard for productivity and gaming',
      imageUrl: 'https://images.unsplash.com/photo-1595225476474-87563907a212',
      costPrice: '35.00',
      salePrice: '74.99',
      stock: 8,
      categoryId: catComputing.id,
    },
  });

  const soldOutMouse = await prisma.product.upsert({
    where: { sku: 'COMP-002' },
    update: {},
    create: {
      sku: 'COMP-002',
      name: 'Ergonomic Vertical Wireless Mouse',
      description:
        'Out-of-stock demo item (hidden on public catalog, visible in staff inventory)',
      imageUrl: 'https://images.unsplash.com/photo-1527864550417-7fd91fc51a46',
      costPrice: '11.00',
      salePrice: '24.99',
      stock: 0,
      categoryId: catComputing.id,
    },
  });

  const smartBulbs = await prisma.product.upsert({
    where: { sku: 'HOME-001' },
    update: {},
    create: {
      sku: 'HOME-001',
      name: 'Smart Wi-Fi RGB LED Bulb (2-Pack)',
      description: 'App and voice controlled dimmable smart bulbs',
      imageUrl: 'https://images.unsplash.com/photo-1550985616-10810253b84d',
      costPrice: '9.50',
      salePrice: '21.00',
      stock: 25,
      categoryId: catSmartHome.id,
    },
  });

  const charger = await prisma.product.upsert({
    where: { sku: 'CABL-001' },
    update: {},
    create: {
      sku: 'CABL-001',
      name: '65W GaN Dual USB-C Fast Charger',
      description: 'Compact laptop and smartphone wall charger',
      imageUrl: 'https://images.unsplash.com/photo-1583863788434-e58a36330cf0',
      costPrice: '14.00',
      salePrice: '32.00',
      stock: 20,
      categoryId: catPower.id,
    },
  });

  // 5. Seed Reconciled Closed Cash Session + Completed POS Sales
  const yesterdayOpen = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const yesterdayClose = new Date(Date.now() - 16 * 60 * 60 * 1000);

  const closedSession = await prisma.cashSession.create({
    data: {
      openedById: cashier.id,
      closedById: cashier.id,
      status: CashSessionStatus.CLOSED,
      openingAmount: '100.00',
      expectedCash: '199.49',
      closingAmount: '199.49',
      difference: '0.00',
      notes: 'Previous day shift — drawer balanced accurately',
      openedAt: yesterdayOpen,
      closedAt: yesterdayClose,
    },
  });

  await prisma.posSale.create({
    data: {
      receiptNumber: 'POS-SEED-0001',
      cashSessionId: closedSession.id,
      cashierId: cashier.id,
      paymentMethod: PaymentMethod.CASH,
      total: '99.49',
      createdAt: new Date(yesterdayOpen.getTime() + 60 * 60 * 1000),
      items: {
        create: [
          {
            productId: headphones.id,
            quantity: 1,
            unitCost: '28.00',
            unitPrice: '59.99',
            subtotal: '59.99',
          },
          {
            productId: speaker.id,
            quantity: 1,
            unitCost: '18.50',
            unitPrice: '39.50',
            subtotal: '39.50',
          },
        ],
      },
    },
  });

  await prisma.posSale.create({
    data: {
      receiptNumber: 'POS-SEED-0002',
      cashSessionId: closedSession.id,
      cashierId: cashier.id,
      paymentMethod: PaymentMethod.TRANSFER_QR,
      total: '74.99',
      createdAt: new Date(yesterdayOpen.getTime() + 2 * 60 * 60 * 1000),
      items: {
        create: [
          {
            productId: keyboard.id,
            quantity: 1,
            unitCost: '35.00',
            unitPrice: '74.99',
            subtotal: '74.99',
          },
        ],
      },
    },
  });

  // 6. Seed Active OPEN Cash Session + Today's POS Sale (ready for immediate live testing)
  const openSession = await prisma.cashSession.create({
    data: {
      openedById: cashier.id,
      status: CashSessionStatus.OPEN,
      openingAmount: '150.00',
      notes: 'Active shift ready for live POS counter sales',
    },
  });

  await prisma.posSale.create({
    data: {
      receiptNumber: 'POS-SEED-0003',
      cashSessionId: openSession.id,
      cashierId: cashier.id,
      paymentMethod: PaymentMethod.CARD,
      total: '56.99',
      items: {
        create: [
          {
            productId: charger.id,
            quantity: 1,
            unitCost: '14.00',
            unitPrice: '32.00',
            subtotal: '32.00',
          },
          {
            productId: soldOutMouse.id,
            quantity: 1,
            unitCost: '11.00',
            unitPrice: '24.99',
            subtotal: '24.99',
          },
        ],
      },
    },
  });

  // 7. Seed E-commerce & Social Media Orders across all 5 fulfillment states
  // (Totals strictly reflect product prices only — zero delivery fees per Business Rule #4)
  await prisma.order.create({
    data: {
      orderNumber: 'ORD-SEED-0001',
      userId: customer1.id,
      channel: OrderChannel.WEB,
      status: OrderStatus.DELIVERED,
      paymentMethod: PaymentMethod.CARD,
      customerName: customer1.name,
      customerPhone: customer1.phone!,
      shippingAddress: `${sofiaHomeAddress.addressLine}, ${sofiaHomeAddress.city}`,
      addressReference: sofiaHomeAddress.reference,
      notes:
        'Delivered via Yango courier; customer paid courier directly for shipping',
      total: '101.99',
      items: {
        create: [
          {
            productId: headphones.id,
            quantity: 1,
            unitCost: '28.00',
            unitPrice: '59.99',
            subtotal: '59.99',
          },
          {
            productId: smartBulbs.id,
            quantity: 2,
            unitCost: '9.50',
            unitPrice: '21.00',
            subtotal: '42.00',
          },
        ],
      },
    },
  });

  await prisma.order.create({
    data: {
      orderNumber: 'ORD-SEED-0002',
      userId: null,
      createdById: cashier.id,
      channel: OrderChannel.SOCIAL_MEDIA,
      status: OrderStatus.IN_TRANSIT,
      paymentMethod: PaymentMethod.TRANSFER_QR,
      customerName: 'Diego Morales (Facebook Marketplace)',
      customerPhone: '+15550199881',
      shippingAddress: '890 Pine Street, Apt 12, Austin',
      addressReference: 'Yellow building next to coffee shop',
      notes: 'Facebook Marketplace sale — dispatched with Uber Flash',
      total: '74.99',
      items: {
        create: [
          {
            productId: keyboard.id,
            quantity: 1,
            unitCost: '35.00',
            unitPrice: '74.99',
            subtotal: '74.99',
          },
        ],
      },
    },
  });

  await prisma.order.create({
    data: {
      orderNumber: 'ORD-SEED-0003',
      userId: customer1.id,
      channel: OrderChannel.WEB,
      status: OrderStatus.PAID,
      paymentMethod: PaymentMethod.TRANSFER_QR,
      customerName: customer1.name,
      customerPhone: customer1.phone!,
      shippingAddress: `${sofiaHomeAddress.addressLine}, ${sofiaHomeAddress.city}`,
      addressReference: sofiaHomeAddress.reference,
      notes: 'Payment verified, awaiting courier pickup',
      total: '64.00',
      items: {
        create: [
          {
            productId: charger.id,
            quantity: 2,
            unitCost: '14.00',
            unitPrice: '32.00',
            subtotal: '64.00',
          },
        ],
      },
    },
  });

  await prisma.order.create({
    data: {
      orderNumber: 'ORD-SEED-0004',
      userId: null,
      createdById: admin.id,
      channel: OrderChannel.SOCIAL_MEDIA,
      status: OrderStatus.PENDING,
      paymentMethod: PaymentMethod.CASH,
      customerName: 'Valeria Cruz (Facebook Marketplace)',
      customerPhone: '+15550199442',
      shippingAddress: '310 Riverside Blvd, Building C, Austin',
      addressReference: 'Security booth entrance',
      notes: 'Awaiting QR transfer confirmation before dispatch',
      total: '39.50',
      items: {
        create: [
          {
            productId: speaker.id,
            quantity: 1,
            unitCost: '18.50',
            unitPrice: '39.50',
            subtotal: '39.50',
          },
        ],
      },
    },
  });

  await prisma.order.create({
    data: {
      orderNumber: 'ORD-SEED-0005',
      userId: customer2.id,
      channel: OrderChannel.WEB,
      status: OrderStatus.CANCELLED,
      paymentMethod: PaymentMethod.CARD,
      customerName: customer2.name,
      customerPhone: customer2.phone!,
      shippingAddress: '128 Willow Creek Drive, Austin',
      addressReference: 'Brick house with blue mailbox',
      notes:
        '[CANCELLED] Customer requested cancellation prior to payment; stock restored',
      total: '21.00',
      items: {
        create: [
          {
            productId: smartBulbs.id,
            quantity: 1,
            unitCost: '9.50',
            unitPrice: '21.00',
            subtotal: '21.00',
          },
        ],
      },
    },
  });

  // 8. Seed Active Shopping Cart for Lucas (ready for 1-click checkout demo)
  const lucasCart = await prisma.cart.upsert({
    where: { userId: customer2.id },
    update: {},
    create: { userId: customer2.id },
  });

  await prisma.cartItem.createMany({
    data: [
      { cartId: lucasCart.id, productId: headphones.id, quantity: 1 },
      { cartId: lucasCart.id, productId: charger.id, quantity: 1 },
    ],
  });

  // 9. Seed Kardex (Inventory Movements) matching product stock history
  await prisma.inventoryMovement.createMany({
    data: [
      {
        productId: headphones.id,
        userId: admin.id,
        type: MovementType.IN,
        quantity: 17,
        previousStock: 0,
        newStock: 17,
        reason: 'Initial inventory load',
      },
      {
        productId: headphones.id,
        userId: cashier.id,
        type: MovementType.OUT_POS,
        quantity: 1,
        previousStock: 17,
        newStock: 16,
        reason: 'POS counter sale (POS-SEED-0001)',
      },
      {
        productId: headphones.id,
        userId: customer1.id,
        type: MovementType.OUT_ORDER,
        quantity: 1,
        previousStock: 16,
        newStock: 15,
        reason: 'E-commerce checkout (ORD-SEED-0001)',
      },
      {
        productId: soldOutMouse.id,
        userId: admin.id,
        type: MovementType.IN,
        quantity: 1,
        previousStock: 0,
        newStock: 1,
        reason: 'Initial inventory load',
      },
      {
        productId: soldOutMouse.id,
        userId: cashier.id,
        type: MovementType.OUT_POS,
        quantity: 1,
        previousStock: 1,
        newStock: 0,
        reason: 'POS counter sale (POS-SEED-0003) — last unit sold at counter',
      },
      {
        productId: smartBulbs.id,
        userId: admin.id,
        type: MovementType.IN,
        quantity: 27,
        previousStock: 0,
        newStock: 27,
        reason: 'Initial inventory load',
      },
      {
        productId: smartBulbs.id,
        userId: customer1.id,
        type: MovementType.OUT_ORDER,
        quantity: 2,
        previousStock: 27,
        newStock: 25,
        reason: 'E-commerce checkout (ORD-SEED-0001)',
      },
      {
        productId: smartBulbs.id,
        userId: customer2.id,
        type: MovementType.OUT_ORDER,
        quantity: 1,
        previousStock: 25,
        newStock: 24,
        reason: 'E-commerce checkout (ORD-SEED-0005)',
      },
      {
        productId: smartBulbs.id,
        userId: customer2.id,
        type: MovementType.RETURN_CANCEL,
        quantity: 1,
        previousStock: 24,
        newStock: 25,
        reason: 'Stock restored from cancelled order (ORD-SEED-0005)',
      },
    ],
  });

  console.log('Seed completed successfully!');
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error('Seed failed:', error);
    await prisma.$disconnect();
    process.exit(1);
  });
