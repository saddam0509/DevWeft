## Decision
A follow-up is the same work item (`retryOf` names it), so it inherits the spec link instead of allocating a new item. The archived-change guard then applies to follow-ups as it does to the original. There is no uniqueness constraint on (change_name, spec_item_id).
