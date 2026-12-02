import Address from "../models/Address.js"


//  /api/address/add
export const addAddress = async(req, res)=>{
    try {
        const { address, userId } = req.body
        const savedAddress = await Address.create({...address, userId})
        res.json({success: true, message: "Address added successfully", address: savedAddress})
    } catch (error) {
        console.log(error.message);
        res.json({ success: false, message: error.message });
    }
}

//  /api/address/get
export const getAddress = async(req, res)=>{
    try {
        const { userId } = req.body
        const addresses = await Address.find({userId}).lean()
        res.json({success: true, addresses})
    } catch (error) {
        console.log(error.message);
        res.json({ success: false, message: error.message });
    }
}
