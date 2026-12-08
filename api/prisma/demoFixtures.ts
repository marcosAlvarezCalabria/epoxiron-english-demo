import { CalculatePriceUseCase } from "../src/application/use-cases/deliveryNotes.js";
import type { Customer } from "../src/domain/entities/Customer.js";
import type { DeliveryNoteInput, DeliveryNoteItemDraft } from "../src/domain/entities/DeliveryNote.js";
import { deliveryNoteInputSchema } from "../src/schemas/deliveryNoteSchemas.js";

const fictionalCustomer = (id: string, label: string, slug: string, fixtureNumber: string) => ({
  id,
  name: `${label} (Demo)`,
  legalName: `${label} (Fictional Demo)`,
  email: `workshop@${slug}.example.invalid`,
  address: "1 Sample Yard, Exampletown",
  fiscalStreet: "1 Sample Yard",
  fiscalCity: "Exampletown",
  fiscalZip: "DEMO",
  fiscalCountryCode: "IE",
  vat: `DEMO-NOT-A-VAT-ID-${fixtureNumber}`,
  notes: "Fictional customer for Epoxiron Demo English."
});

export const demoCustomers = [
  {
    ...fictionalCustomer("df217408-4a13-4bf1-93ba-2e11309e372a", "Loamwing Metalworks", "loamwing", "01"),
    pricePerLinearMeter: 3.2,
    pricePerSquareMeter: 18,
    minimumRate: 1.8,
    specialPieces: [{ name: "FLANGED BRACKET", price: 4.5 }]
  },
  {
    ...fictionalCustomer("94d6c40a-f43c-4970-917e-55f8c3cb437c", "Mistspindle Displays", "mistspindle", "02"),
    pricePerLinearMeter: 2.9,
    pricePerSquareMeter: 15,
    minimumRate: 1.65,
    specialPieces: [{ name: "DISPLAY FOOT", price: 3.75 }]
  },
  {
    ...fictionalCustomer("5705547f-7024-4c62-a6ce-8f2b4c183244", "Kiteforge Enclosures", "kiteforge", "03"),
    pricePerLinearMeter: 3.6,
    pricePerSquareMeter: 20,
    minimumRate: 2,
    specialPieces: [{ name: "VENT COVER", price: 5.25 }]
  },
  {
    ...fictionalCustomer("59dd82ae-3f21-497a-9c52-6ef33cb9ffa0", "Bramblequay Railworks", "bramblequay", "04"),
    pricePerLinearMeter: 4.1,
    pricePerSquareMeter: 19.5,
    minimumRate: 2.4,
    specialPieces: [{ name: "HANDRAIL SADDLE", price: 6.8 }]
  },
  {
    ...fictionalCustomer("9518ca56-2bf2-4646-bab9-2704c00a4154", "Sablefen Kitchen Systems", "sablefen", "05"),
    pricePerLinearMeter: 3.4,
    pricePerSquareMeter: 22,
    minimumRate: 2.25,
    specialPieces: [{ name: "SHELF CLIP", price: 2.6 }]
  },
  {
    ...fictionalCustomer("10079a2b-984c-4e92-887a-37ab87d88cc0", "Copperlark Signs", "copperlark", "06"),
    pricePerLinearMeter: 2.7,
    pricePerSquareMeter: 17.8,
    minimumRate: 1.95,
    specialPieces: [{ name: "SIGN STANDOFF", price: 3.2 }]
  }
] as const;

const noteExamples = [
  {
    id: "337a6dcd-c4a9-4973-a457-9b1c335fd429",
    number: "DEMO-001",
    customer: demoCustomers[0],
    ageInDays: 0,
    status: "DRAFT",
    items: [
      { description: "ALUMINIUM RAIL", color: "RAL 7016", linearMeters: 1.5, quantity: 6 },
      { description: "FLANGED BRACKET", color: "RAL 7016", texture: "MATE", quantity: 8 }
    ]
  },
  {
    id: "81dbf447-8d3c-47ac-9f4f-931ddde55650",
    number: "DEMO-002",
    customer: demoCustomers[1],
    ageInDays: 0,
    status: "PENDING",
    items: [
      { description: "DISPLAY PANEL", color: "RAL 9005", widthMm: 800, heightMm: 500, texture: "TEXTURADO", quantity: 4 },
      { description: "DISPLAY FOOT", color: "RAL 9005", quantity: 4 }
    ]
  },
  {
    id: "f823fa9b-28d0-41ec-ac75-228b0811dbf5",
    number: "DEMO-003",
    customer: demoCustomers[2],
    ageInDays: 2,
    status: "REVIEWED",
    items: [
      { description: "ENCLOSURE DOOR", color: "RAL 7035", widthMm: 600, heightMm: 900, primer: true, quantity: 3 },
      { description: "VENT COVER", color: "RAL 7035", quantity: 3 }
    ]
  },
  {
    id: "90a13176-1c14-473a-9b96-b843ff853ce7",
    number: "DEMO-004",
    customer: demoCustomers[0],
    ageInDays: 0,
    status: "REVIEWED",
    items: [
      { description: "ALUMINIUM RAIL", color: "RAL 7016", linearMeters: 2, texture: "MATE", quantity: 5 },
      { description: "FLANGED BRACKET", color: "RAL 7016", texture: "MATE", quantity: 10 }
    ]
  },
  {
    id: "4ee3ef03-b247-499b-9693-cb2f3cd0ed74",
    number: "DEMO-005",
    customer: demoCustomers[0],
    ageInDays: 0,
    status: "REVIEWED",
    items: [
      { description: "ACCESS PANEL", color: "RAL 9005", widthMm: 800, heightMm: 500, primer: true, quantity: 4 },
      { description: "FLANGED BRACKET", color: "RAL 9005", texture: "TEXTURADO", quantity: 6 }
    ]
  },
  {
    id: "bf82ab47-2706-44eb-84c0-25dc6da9751f",
    number: "DEMO-006",
    customer: demoCustomers[1],
    ageInDays: 0,
    status: "PENDING",
    items: [
      { description: "DISPLAY PANEL", color: "RAL 9010", widthMm: 700, heightMm: 400, quantity: 3 },
      { description: "DISPLAY FOOT", color: "RAL 9010", quantity: 6 }
    ]
  },
  {
    id: "71094171-dde8-42f5-9318-cae13f581fbb",
    number: "DEMO-007",
    customer: demoCustomers[2],
    ageInDays: 0,
    status: "DRAFT",
    items: [
      { description: "VENT COVER", color: "RAL 7035", quantity: 4 },
      { description: "HINGE PLATE", color: "RAL 7035", pricingMode: "UNIT", customUnitPrice: 3.8, quantity: 8 }
    ]
  },
  {
    id: "571734e0-b21e-4d4a-8393-5b71000c9165",
    number: "DEMO-008",
    customer: demoCustomers[3],
    ageInDays: 0,
    status: "REVIEWED",
    items: [
      { description: "BALUSTRADE RAIL", color: "RAL 5003", linearMeters: 1.8, primer: true, quantity: 6 },
      { description: "HANDRAIL SADDLE", color: "RAL 5003", quantity: 12 }
    ]
  },
  {
    id: "bc79ffae-0bfd-4aeb-a0f8-d63bb79394d1",
    number: "DEMO-009",
    customer: demoCustomers[4],
    ageInDays: 0,
    status: "PENDING",
    items: [
      { description: "SERVICE SHELF", color: "RAL 9016", widthMm: 1000, heightMm: 500, texture: "MATE", quantity: 5 },
      { description: "SHELF CLIP", color: "RAL 9016", quantity: 20 }
    ]
  },
  {
    id: "4f783ba5-9abe-4227-bd2d-694dc11e5ef2",
    number: "DEMO-010",
    customer: demoCustomers[5],
    ageInDays: 0,
    status: "REVIEWED",
    items: [
      { description: "FOLDED SIGN TRAY", color: "RAL 3005", widthMm: 1200, heightMm: 500, thickness: 1, quantity: 3 },
      { description: "SIGN STANDOFF", color: "RAL 3005", quantity: 12 }
    ]
  },
  {
    id: "1ded4c5f-3b37-421c-9a1f-6da84925638e",
    number: "DEMO-011",
    customer: demoCustomers[3],
    ageInDays: 0,
    status: "REVIEWED",
    items: [
      { description: "RAIL END CAP", color: "RAL 5003", pricingMode: "UNIT", customUnitPrice: 5.2, quantity: 8 },
      { description: "HANDRAIL SADDLE", color: "RAL 5003", quantity: 4 }
    ]
  }
] satisfies Array<{
  id: string;
  number: string;
  customer: (typeof demoCustomers)[number];
  ageInDays: number;
  status: DeliveryNoteInput["status"];
  items: DeliveryNoteItemDraft[];
}>;

const calculatePrice = new CalculatePriceUseCase();

export const buildDemoDeliveryNotes = (referenceDate: Date, customers?: ReadonlyMap<string, Customer>) => noteExamples.flatMap((fixture) => {
  const date = new Date(referenceDate);
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() - fixture.ageInDays);

  const defaultCustomer: Customer = {
    ...fixture.customer,
    specialPieces: [...fixture.customer.specialPieces],
    phone: null,
    fiscalStreet2: null,
    fiscalProvince: null,
    paymentTermCode: null,
    active: true,
    grosorPrecio: null,
    createdAt: date,
    updatedAt: date
  };
  const customer = customers ? customers.get(fixture.customer.id) : defaultCustomer;
  if (!customer?.active) return [];
  const input = deliveryNoteInputSchema.parse({
    customerId: customer.id,
    date,
    status: fixture.status,
    notes: "Fictional delivery note for Epoxiron Demo English.",
    items: fixture.items
  });
  const items = input.items.map(({ saveAsSpecialPiece: _saveAsSpecialPiece, ...item }) => ({
    ...item,
    ...calculatePrice.execute(item, customer)
  }));
  const totalAmount = items.reduce((cents, item) => cents + Math.round(item.totalPrice * 100), 0) / 100;

  return [{
    id: fixture.id,
    number: fixture.number,
    customerId: customer.id,
    customerName: customer.name,
    date,
    status: input.status,
    notes: input.notes,
    totalAmount,
    items
  }];
});
