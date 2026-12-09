# Outline maps for Maps practice

`app/src/content/maps/india.json` and `world.json` are built from Natural Earth (public domain), in the **India point of view** edition. That edition draws India's borders as the Government of India does, including all of Jammu and Kashmir and Ladakh.

```
pip install shapely
# from github.com/nvkelso/natural-earth-vector/tree/master/geojson:
#   ne_10m_admin_0_countries_ind.geojson, ne_10m_rivers_lake_centerlines.geojson
python3 scripts/maps/build_maps.py <folder with those files>
```

Places (passes, peaks, parks, wetlands, ports, coasts, straits, world places in the news) are hand-listed in `app/src/content/maps/places.ts`. Each has approximate coordinates, a tap tolerance in km and a one-line fact. Rivers come from the Natural Earth data and are named in `RIVERS` in the script.
