from flask import Blueprint, request, jsonify
from bson.objectid import ObjectId
from extensions import db
from models.Tideline_model import serialize_product
from flask_cors import cross_origin

products_bp = Blueprint('products', __name__, url_prefix='/products')


@products_bp.route('', methods=['POST'])
@products_bp.route('/', methods=['POST'])
def create_product():
    data = request.json

    # No transformation needed for embedded category
    # category stays as a dict

    res = db.products.insert_one(data)
    d = db.products.find_one({"_id": res.inserted_id})

    return jsonify(serialize_product(d)), 201


@products_bp.route('', methods=['GET'])
@products_bp.route('/', methods=['GET'])
def list_products():
    products = db.products.find()
    return jsonify([serialize_product(p) for p in products]), 200


@products_bp.route('/<product_id>', methods=['PUT'])
def update_product(product_id):
    try:
        data = request.json

        db.products.update_one(
            {"_id": ObjectId(product_id)},
            {"$set": data}
        )

        p = db.products.find_one({"_id": ObjectId(product_id)})
        return jsonify(serialize_product(p)), 200

    except Exception:
        return jsonify({"error": "Invalid product_id or data"}), 400


@products_bp.route('/<product_id>', methods=['DELETE'])
def delete_product(product_id):
    try:
        db.products.delete_one({"_id": ObjectId(product_id)})
        return '', 204

    except Exception:
        return jsonify({"error": "Invalid product_id"}), 400