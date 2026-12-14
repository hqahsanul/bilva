import { connectMongo, disconnectMongo } from "../src/lib/db/mongo.js";
import { BilvaCustomerModel, UserModel } from "../src/lib/models/index.js";
const [shopperId, customerId, flag] = process.argv.slice(2);
if (!shopperId?.startsWith("usr_") || !customerId?.startsWith("cust_"))
    throw Error("Expected shopper public ID and customer public ID");
await connectMongo();
try {
    const [user, customer, linked] = await Promise.all([
        UserModel.findOne({ pub_id: shopperId, role: "shopper" }).lean(),
        BilvaCustomerModel.findOne({ pub_id: customerId }).lean(),
        BilvaCustomerModel.exists({ shopperId }),
    ]);
    if (!user || !customer || linked || customer.shopperId)
        throw Error("Missing record or link already present. Review records manually.");
    const matchingPhone = user.phone && user.phone === customer.phone;
    const matchingEmail = user.emailVerifiedAt && user.email === customer.email;
    if (!matchingPhone && !matchingEmail)
        throw Error("No matching verified identifier. Do not link automatically.");
    if (flag !== "--apply")
        console.log("Dry run only. Confirm historical ownership independently before applying this link.");
    else {
        const result = await BilvaCustomerModel.updateOne({ _id: customer._id, shopperId: null, updatedAt: customer.updatedAt }, { $set: { shopperId } });
        if (!result.modifiedCount)
            throw Error("Customer record changed. Retry after review.");
        console.log("Linked", customerId, "to", shopperId);
    }
}
finally {
    await disconnectMongo();
}
//# sourceMappingURL=link-shopper.js.map