-- DROP EXISTING TRIGGER
BEGIN
  EXECUTE IMMEDIATE 'DROP TRIGGER trg_inventory_audit';
EXCEPTION
  WHEN OTHERS THEN NULL; -- Ignore if trigger doesn't exist
END;
/

-- TRIGGER REMOVED: We handle transaction logging manually in the application code
-- with performed_by user tracking. This avoids duplicate logs.

-- COMPLETE TRANSFER PROCEDURE
CREATE OR REPLACE PROCEDURE complete_transfer(
  p_transfer_id IN NUMBER,
  p_user_id IN NUMBER
) AS
  v_source_wh NUMBER;
  v_dest_wh NUMBER;
  v_product_id NUMBER;
  v_qty NUMBER;
  CURSOR transfer_lines IS
    SELECT product_id, qty_requested
    FROM transfer_line_items
    WHERE transfer_id = p_transfer_id;
BEGIN
  -- Lock transfer record and get warehouse IDs
  SELECT source_warehouse_id, destination_warehouse_id
  INTO v_source_wh, v_dest_wh
  FROM transfer_orders
  WHERE id = p_transfer_id
  FOR UPDATE NOWAIT;

  -- Process each line item in the transfer
  FOR line IN transfer_lines LOOP
    v_product_id := line.product_id;
    v_qty := line.qty_requested;
    
    -- Reduce inventory at source warehouse
    UPDATE inventory 
    SET quantity_on_hand = quantity_on_hand - v_qty
    WHERE warehouse_id = v_source_wh 
      AND product_id = v_product_id;
    
    -- Increase inventory at destination warehouse
    UPDATE inventory 
    SET quantity_on_hand = quantity_on_hand + v_qty
    WHERE warehouse_id = v_dest_wh 
      AND product_id = v_product_id;
  END LOOP;

  COMMIT;
EXCEPTION
  WHEN OTHERS THEN
    ROLLBACK;
    RAISE;
END complete_transfer;
/
