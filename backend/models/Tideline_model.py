from extensions import db


# def serialize_dog(d):
#     result = {
#         "id": str(d["_id"]),
#         "name": d.get("name"),
#         "age": d.get("age"),
#         "breed": d.get("breed"),
#     }s

#     # מאוחר יותר נוסיף גם שדה בעלים לכלב
#     # נדון בכך בהמשך השקפים
#     if "owner_id" in d:  
#         result["owner_id"] = str(d["owner_id"])

#     return result


def serialize_product(d):
    if "category" in d and d["category"] is not None:
        category_data = {
            "id": str(d["category"].get("_id")),
            "name": d["category"].get("name")       
        }
    else:
        category_data = None

    return {
        "id": str(d["_id"]),
        "name": d.get("name"),
        "image": d.get("image"),
        "price": d.get("price"),
        "category": category_data
    }
        

def get_products_with_categories():
    pipeline = [
        {
            "$lookup": {
                "from": "categories",
                "localField": "category_id",
                "foreignField": "_id",
                "as": "category"
            }
        },
        {
            "$unwind": {
                "path": "$category",
                "preserveNullAndEmptyArrays": True
            }
        }
    ]
    return list(db.products.aggregate(pipeline))
        

        